import { describe, expect, it } from "vitest";
import {
  buildArCoasterPayload,
  estimatePoseFromQrQuad,
  lerpMarkerPose,
  parseArCoasterSlot,
  parseArMarkerRoomSlug,
} from "@/lib/ar-pose";
import { DEFAULT_GEMINI_MODEL, filterAnswerLeak } from "@/lib/gemini";
import { STORY_ARC_LIST } from "@/data/stories";
import { getStoryArProfile, STORY_AR_PROFILES } from "@/types/ar";

describe("Room QR & AR Coaster payloads + 4-corner pose estimator", () => {
  it("encodes and parses valid AR coaster slots 1..4", () => {
    const p1 = buildArCoasterPayload(1, "the-kitchen");
    expect(p1).toBe("NYE-AR-PAD:1:the-kitchen");
    expect(parseArCoasterSlot(p1)).toBe(1);
    expect(parseArCoasterSlot("NYE-AR-PAD:4")).toBe(4);
    expect(parseArCoasterSlot("NYE-AR-PAD:9")).toBeNull();
    expect(
      parseArCoasterSlot("https://nye-escape.netlify.app/enter/the-kitchen?k=123"),
    ).toBeNull();
  });

  it("extracts roomSlug from both AR coasters and room doorway QR posters", () => {
    expect(parseArMarkerRoomSlug("NYE-AR-PAD:1:the-kitchen")).toBe("the-kitchen");
    expect(parseArMarkerRoomSlug("NYE-AR-PAD:3:the-green-room")).toBe(
      "the-green-room",
    );
    expect(parseArMarkerRoomSlug("NYE-AR-PAD:2")).toBeNull();
    expect(
      parseArMarkerRoomSlug(
        "https://nye-escape-2026.netlify.app/g/nye-2026/enter/the-plug?k=tok123",
      ),
    ).toBe("the-plug");
    expect(
      parseArMarkerRoomSlug("https://nye-escape-2026.netlify.app/enter/the-great-hall?k=abc"),
    ).toBe("the-great-hall");
  });

  it("estimates centered NDC pose, scale, roomSlug, and table foreshortening tilt from a QR quad", () => {
    const pose = estimatePoseFromQrQuad(
      {
        topLeftCorner: { x: 185, y: 260 },
        topRightCorner: { x: 295, y: 260 }, // top width = 110
        bottomRightCorner: { x: 305, y: 380 },
        bottomLeftCorner: { x: 175, y: 380 }, // bottom width = 130
      },
      480,
      640,
      "NYE-AR-PAD:2:the-plug",
    );

    expect(pose.ndcX).toBeCloseTo(0, 2);
    expect(pose.ndcY).toBeCloseTo(0, 2);
    expect(pose.padSlot).toBe(2);
    expect(pose.roomSlug).toBe("the-plug");
    expect(pose.scale).toBeGreaterThan(0.2);
    expect(pose.scale).toBeLessThan(0.4);
    expect(pose.tiltX).toBeGreaterThan(0);
  });

  it("smoothly interpolates marker poses across shortest angular delta", () => {
    const prev = estimatePoseFromQrQuad(
      {
        topLeftCorner: { x: 100, y: 100 },
        topRightCorner: { x: 200, y: 100 },
        bottomRightCorner: { x: 200, y: 200 },
        bottomLeftCorner: { x: 100, y: 200 },
      },
      400,
      400,
      "NYE-AR-PAD:1:the-kitchen",
    );
    const next = { ...prev, ndcX: 0.5, rotationZ: Math.PI * 1.9 };
    const smoothed = lerpMarkerPose({ ...prev, rotationZ: 0.1 }, next, 0.5);
    expect(smoothed.ndcX).toBeGreaterThan(prev.ndcX);
    expect(smoothed.ndcX).toBeLessThan(0.5);
    expect(Math.abs(smoothed.rotationZ)).toBeLessThan(0.35);
    expect(smoothed.roomSlug).toBe("the-kitchen");
  });
});

describe("Scenario-distinct Room QR AR profiles & Gemini model", () => {
  it("uses gemini-4-hydrogen as the default Gemini model", () => {
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-4-hydrogen");
  });

  it("defines unique Room QR AR profiles for all 6 story scenarios", () => {
    expect(STORY_ARC_LIST.length).toBe(6);
    const scannerNames = new Set<string>();
    const padTitles = new Set<string>();

    for (const story of STORY_ARC_LIST) {
      const profile = getStoryArProfile(story.id);
      expect(STORY_AR_PROFILES[story.id]).toBeDefined();
      expect(profile.storyId).toBe(story.id);
      scannerNames.add(profile.scannerName);
      padTitles.add(profile.tablePadTitle);
    }

    expect(scannerNames.size).toBe(6);
    expect(padTitles.size).toBe(6);
  });

  it("blocks answer leaks in AI nudges", () => {
    const leaked = filterAnswerLeak(
      "That wooden sign clearly says CUISINE above the ORANGE and WHITE pots!",
      ["CUISINE ORANGE WHITE"],
      [["CUISINE"], ["ORANGE", "RED"], ["WHITE"]],
      [],
    );
    expect(leaked.safe).toBe(false);

    const clean = filterAnswerLeak(
      "Strong resonance above the range cooker! Read the carved word and inspect both pot colours left to right.",
      ["CUISINE ORANGE WHITE"],
      [["CUISINE"], ["ORANGE", "RED"], ["WHITE"]],
      [],
    );
    expect(clean.safe).toBe(true);
  });
});
