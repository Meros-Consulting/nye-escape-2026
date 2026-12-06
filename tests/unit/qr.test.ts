import { describe, expect, it } from "vitest";
import { buildRoomEnterUrl, parseRoomQrPayload } from "@/lib/qr";

describe("QR payload builder & parser", () => {
  it("builds a clean deep-link URL without duplicate slashes", () => {
    expect(
      buildRoomEnterUrl(
        "https://nye-escape.netlify.app/",
        "the-kitchen",
        "kitchen-nye-2026",
      ),
    ).toBe("https://nye-escape.netlify.app/enter/the-kitchen?k=kitchen-nye-2026");
  });

  it("parses full https QR URLs with ?k= token", () => {
    expect(
      parseRoomQrPayload(
        "https://nye-escape.netlify.app/enter/the-kitchen?k=kitchen-nye-2026",
      ),
    ).toEqual({
      roomSlug: "the-kitchen",
      codeOrToken: "kitchen-nye-2026",
    });
  });

  it("parses relative /enter/ paths with ?code= PIN", () => {
    expect(parseRoomQrPayload("/enter/the-plug?code=7390")).toEqual({
      roomSlug: "the-plug",
      codeOrToken: "7390",
    });
  });

  it("accepts raw 4-digit PINs and rejects empty strings", () => {
    expect(parseRoomQrPayload("4821")).toEqual({ codeOrToken: "4821" });
    expect(parseRoomQrPayload("   ")).toBeNull();
    expect(parseRoomQrPayload("https://nye-escape.netlify.app/enter/the-kitchen")).toBeNull();
  });
});
