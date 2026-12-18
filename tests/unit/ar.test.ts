import { describe, expect, it } from "vitest";
import {
  buildArCoasterPayload,
  estimatePoseFromQrQuad,
  lerpMarkerPose,
  parseArCoasterSlot,
} from "@/lib/ar-pose";
import { DEFAULT_GEMINI_MODEL, filterAnswerLeak } from "@/lib/gemini";
import {
  AR_BROADCAST_PREFIX,
  getStoryArProfile,
  isArWindowBroadcast,
  STORY_AR_PROFILES,
  stripArBroadcastPrefix,
} from "@/types/ar";

describe("AR Coaster payloads & 4-corner pose estimator", () => {
  it("encodes and parses valid AR coaster slots 1..4", () => {
    const p1 = buildArCoasterPayload(1, "the-kitchen");
    expect(p1).toBe("NYE-AR-PAD:1:the-kitchen");
    expect(parseArCoasterSlot(p1)).toBe(1);
    expect(parseArCoasterSlot("NYE-AR-PAD:4")).toBe(4);
    expect(parseArCoasterSlot("NYE-AR-PAD:9")).toBeNull();
    expect(parseArCoasterSlot("https://nye-escape.netlify.app/enter/the-kitchen?k=123")).toBeNull();
  });

  it("estimates centered NDC pose, scale, and table foreshortening tilt from a QR quad", () => {
    // Centered 120x120 coaster in a 480x640 frame, slightly wider at the bottom (flat on table)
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
    expect(pose.scale).toBeGreaterThan(0.2);
    expect(pose.scale).toBeLessThan(0.4);
    expect(pose.tiltX).toBeGreaterThan(0); // bottom wider than top -> tilted away on table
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
      "NYE-AR-PAD:1",
    );
    const next = { ...prev, ndcX: 0.5, rotationZ: Math.PI * 1.9 };
    const smoothed = lerpMarkerPose({ ...prev, rotationZ: 0.1 }, next, 0.5);
    expect(smoothed.ndcX).toBeGreaterThan(prev.ndcX);
    expect(smoothed.ndcX).toBeLessThan(0.5);
    expect(Math.abs(smoothed.rotationZ)).toBeLessThan(0.35);
  });
});

describe("Story AR profiles, Host AR Window broadcasts & Gemini model", () => {
  it("uses gemini-4-hydrogen as the default Gemini model", () => {
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-4-hydrogen");
  });

  it("maps every story arc to a themed scanner, table pad, and window spectacle", () => {
    expect(getStoryArProfile("zombie-outbreak").spectacleType).toBe("zombies");
    expect(getStoryArProfile("spy-cipher").spectacleType).toBe("helicopter");
    expect(getStoryArProfile("time-rift").spectacleType).toBe("time-rift");
    expect(getStoryArProfile("grand-heist").spectacleType).toBe("laser-chopper");
    expect(getStoryArProfile("dino-escape").spectacleType).toBe("dinos");
    expect(getStoryArProfile("stillageddon").spectacleType).toBe("stillage-hopper");
  });

  it("detects and strips [AR:WINDOW] prefixes cleanly for phones and TV", () => {
    const zombieAlert = STORY_AR_PROFILES["zombie-outbreak"].windowHostBroadcastTag;
    expect(zombieAlert.startsWith(AR_BROADCAST_PREFIX)).toBe(true);
    expect(isArWindowBroadcast(zombieAlert)).toBe(true);
    expect(isArWindowBroadcast("Prosecco topped up!")).toBe(false);
    expect(stripArBroadcastPrefix(zombieAlert)).not.toContain(AR_BROADCAST_PREFIX);
  });

  it("blocks answer leaks in AR scanner readouts", () => {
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
