import { describe, expect, it } from "vitest";
import {
  generateGameJoinCode,
  generateRoomEntryCode,
  slugifyText,
} from "@/lib/escape-helpers";
import {
  canHostAccessGame,
  normalizeEmail,
  type HostIdentity,
} from "@/lib/host-auth";
import { buildGameLobbyUrl } from "@/lib/qr";

describe("Multi-host access control & escape helpers", () => {
  it("normalizes host emails consistently", () => {
    expect(normalizeEmail("  Host@Example.COM ")).toBe("host@example.com");
  });

  it("isolates escapes per host while allowing super_admin and solo-demo", () => {
    const hostA: HostIdentity = {
      mode: "supabase",
      userId: "user-a",
      email: "a@example.com",
      role: "host",
    };
    const superAdmin: HostIdentity = {
      mode: "supabase",
      userId: "user-admin",
      email: "admin@example.com",
      role: "super_admin",
    };

    expect(canHostAccessGame(hostA, "user-a")).toBe(true);
    expect(canHostAccessGame(hostA, "user-b")).toBe(false);
    expect(canHostAccessGame(hostA, null)).toBe(false);
    expect(canHostAccessGame(superAdmin, "user-b")).toBe(true);
    expect(canHostAccessGame(superAdmin, null)).toBe(true);
  });

  it("slugifies escape titles and builds clean lobby URLs", () => {
    expect(slugifyText("Sarah's 30th House Escape!")).toBe(
      "sarah-s-30th-house-escape",
    );
    expect(slugifyText("   ", "fallback")).toBe("fallback");
    expect(
      buildGameLobbyUrl("https://escape.example.com/", "sarahs-30th"),
    ).toBe("https://escape.example.com/g/sarahs-30th");
  });

  it("generates valid 6-char game codes and 4-digit room PINs", () => {
    const joinCode = generateGameJoinCode();
    expect(joinCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

    const pin = generateRoomEntryCode();
    expect(pin).toMatch(/^\d{4}$/);
  });
});
