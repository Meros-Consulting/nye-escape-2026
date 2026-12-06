import { describe, expect, it } from "vitest";
import {
  checkAdminPinRateLimit,
  clearFailedAdminPin,
  createAdminSessionToken,
  isPinValid,
  recordFailedAdminPin,
  verifyAdminSessionToken,
} from "@/lib/admin-auth";
import { DraftPuzzleListSchema, filterAnswerLeak } from "@/lib/gemini";

describe("admin auth HMAC session & PIN rate-limit", () => {
  it("validates the default 2026 PIN and rejects wrong PINs", () => {
    expect(isPinValid("2026")).toBe(true);
    expect(isPinValid("0000")).toBe(false);
    expect(isPinValid("20261")).toBe(false);
  });

  it("signs, verifies, and expires HMAC admin session tokens", () => {
    const now = 1_700_000_000_000;
    const token = createAdminSessionToken(now);
    expect(verifyAdminSessionToken(token, now + 1000)).toBe(true);
    expect(verifyAdminSessionToken(`${token}x`, now + 1000)).toBe(false);
    // Expired after 8 hours
    expect(verifyAdminSessionToken(token, now + 9 * 60 * 60 * 1000)).toBe(false);
  });

  it("locks out after 5 wrong PIN attempts in 5 minutes", () => {
    const ip = "192.168.1.99";
    const base = 1_700_000_000_000;
    clearFailedAdminPin(ip);
    for (let i = 0; i < 4; i++) {
      recordFailedAdminPin(ip, base + i * 1000);
    }
    expect(checkAdminPinRateLimit(ip, base + 5000).blocked).toBe(false);
    recordFailedAdminPin(ip, base + 6000);
    expect(checkAdminPinRateLimit(ip, base + 7000).blocked).toBe(true);
    clearFailedAdminPin(ip);
  });
});

describe("Gemini AI answer-leak post-filter & draft schema", () => {
  const accepted = ["CUISINEORANGEWHITE", "CUISINEREDWHITE"];
  const parts = [["CUISINE"], ["ORANGE", "RED"], ["WHITE"]];

  it("blocks a nudge that leaks an unguessed answer part", () => {
    const leaked = filterAnswerLeak(
      "Great job on CUISINE — now look at the WHITE pot on the right!",
      accepted,
      parts,
      ["CUISINE ORANGE"],
    );
    expect(leaked.safe).toBe(false);
  });

  it("allows a nudge referencing parts the team already guessed", () => {
    const safe = filterAnswerLeak(
      "Nice work spotting CUISINE and ORANGE! Take another look at the second lidded pot on the right.",
      accepted,
      parts,
      ["CUISINE ORANGE"],
    );
    expect(safe.safe).toBe(true);
    expect(safe.text).toContain("CUISINE");
  });

  it("validates structured Gemini puzzle draft JSON", () => {
    const sample = {
      puzzles: [
        {
          title: "The Fireplace Mantel",
          prompt: "Count the brass candlesticks on the mantel.",
          inputType: "digits",
          placeholder: "0",
          formatHint: "NUMBER",
          acceptedAnswers: ["4"],
          answerParts: [],
          hints: [
            { tier: 1, text: "Look above the fireplace.", penaltySeconds: 30 },
            { tier: 2, text: "Count only the brass holders.", penaltySeconds: 60 },
            { tier: 3, text: "There are two on each side.", penaltySeconds: 120 },
          ],
          physicalDependencies: ["4 brass candlesticks on mantel"],
          needsCountVerification: true,
        },
      ],
    };
    const parsed = DraftPuzzleListSchema.parse(sample);
    expect(parsed.puzzles[0].needsCountVerification).toBe(true);
  });
});
