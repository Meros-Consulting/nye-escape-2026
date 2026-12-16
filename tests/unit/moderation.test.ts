import { describe, expect, it, vi } from "vitest";
import {
  containsProhibitedLanguage,
  validateUserText,
} from "@/lib/moderation";

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServiceClient: () => null,
}));

import { POST } from "@/app/api/report/route";

describe("content moderation helper", () => {
  it("allows normal family-friendly names and words without false positives", () => {
    expect(containsProhibitedLanguage("The Midnight Detectives")).toBe(false);
    expect(containsProhibitedLanguage("Classic Escape")).toBe(false);
    expect(containsProhibitedLanguage("Assassin's Cipher")).toBe(false);
    expect(validateUserText("Team Starlight", "Team name")).toEqual({
      ok: true,
    });
  });

  it("blocks explicit profanity and leetspeak variants", () => {
    expect(containsProhibitedLanguage("Team Fuck")).toBe(true);
    expect(containsProhibitedLanguage("sh1t squad")).toBe(true);
    expect(containsProhibitedLanguage("b1tches")).toBe(true);
    const res = validateUserText("fucks given", "Team name");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("Team name");
    }
  });
});

describe("POST /api/report", () => {
  it("rejects invalid payloads", async () => {
    const req = new Request("http://localhost:3000/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: "unknown", reason: "x" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("accepts valid AI content reports and returns a reportId", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const req = new Request("http://localhost:3000/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "ai_nudge",
        targetId: "task-1",
        reason: "Hint spoiled the wrong puzzle",
        contentSnippet: "Look behind the sofa",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; reportId: string };
    expect(body.ok).toBe(true);
    expect(body.reportId).toBeTruthy();
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
