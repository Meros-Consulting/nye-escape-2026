import { describe, expect, it } from "vitest";
import { DraftPuzzleSchema, verifyPhotoMatchTask } from "@/lib/gemini";
import {
  expandCropBoxForHints,
  isNearMissTypo,
  levenshteinDistance,
} from "@/lib/normalize";
import { MemoryGameStore } from "@/lib/store/memory-store";

describe("Interactive tasks — typo forgiveness & crop math", () => {
  it("computes Levenshtein distance accurately", () => {
    expect(levenshteinDistance("SOLSTICE", "SOLSTICE")).toBe(0);
    expect(levenshteinDistance("SOLSTCE", "SOLSTICE")).toBe(1);
    expect(levenshteinDistance("CHAMPANGE", "CHAMPAGNE")).toBe(2);
    expect(levenshteinDistance("KNOSSOS", "KNOSOS")).toBe(1);
  });

  it("flags 1-letter typos on >= 6-char text answers without flagging digits or short words", () => {
    expect(isNearMissTypo("SOLSTCE", ["SOLSTICE"], "text")).toBe(true);
    expect(isNearMissTypo("SOLSTICE", ["SOLSTICE"], "text")).toBe(false);
    expect(isNearMissTypo("225", ["224"], "digits")).toBe(false);
    expect(isNearMissTypo("CAT", ["CAR"], "text")).toBe(false);
  });

  it("expands Evidence Photo Crop boxes progressively as hints are revealed", () => {
    const base: [number, number, number, number] = [300, 400, 500, 600];
    expect(expandCropBoxForHints(base, 0)).toEqual([300, 400, 500, 600]);
    expect(expandCropBoxForHints(base, 1)).toEqual([160, 260, 640, 740]);
    expect(expandCropBoxForHints(base, 2)).toEqual([20, 120, 780, 880]);
    // Clamps to 0..1000
    expect(expandCropBoxForHints(base, 3)).toEqual([0, 0, 920, 1000]);
  });
});

describe("DraftPuzzleSchema — multi-mechanic validation", () => {
  const baseHints = [
    { tier: 1, text: "Look left.", penaltySeconds: 30 },
    { tier: 2, text: "Check the shelf.", penaltySeconds: 60 },
    { tier: 3, text: "Third book from the left.", penaltySeconds: 120 },
  ];

  it("accepts a color_sequence task with mediaClueDraft bounding box", () => {
    const parsed = DraftPuzzleSchema.parse({
      title: "Bookshelf Spectrum",
      prompt: "Tap the colors of the 4 tallest spines.",
      inputType: "text",
      taskType: "color_sequence",
      taskConfig: {
        sequenceLength: 4,
        colorSwatches: [
          { id: "cobalt", label: "Cobalt", hex: "#2563EB", symbol: "■" },
          { id: "amber", label: "Amber", hex: "#D97706", symbol: "▲" },
        ],
      },
      mediaClueDraft: {
        photoIndex: 0,
        box: [120, 220, 480, 560],
        filter: "noir",
        caption: "Shelf Frame",
      },
      acceptedAnswers: ["COBALT-AMBER"],
      hints: baseHints,
    });

    expect(parsed.taskType).toBe("color_sequence");
    expect(parsed.mediaClueDraft?.box).toEqual([120, 220, 480, 560]);
    expect(parsed.taskConfig?.colorSwatches).toHaveLength(2);
  });

  it("defaults taskType to inputType when omitted (backward compatibility)", () => {
    const parsed = DraftPuzzleSchema.parse({
      title: "Legacy Lock",
      prompt: "Enter the 3-digit code.",
      inputType: "digits",
      acceptedAnswers: ["224"],
      hints: baseHints,
    });
    expect(parsed.taskType).toBe("digits");
    expect(parsed.inputType).toBe("digits");
  });

  it("forces inputType=digits for dial_lock tasks", () => {
    const parsed = DraftPuzzleSchema.parse({
      title: "Mantel Tumbler",
      prompt: "Spin the 4 wheels.",
      inputType: "text",
      taskType: "dial_lock",
      taskConfig: { dialLength: 4, dialLabels: ["A", "B", "C", "D"] },
      acceptedAnswers: ["3427"],
      hints: baseHints,
    });
    expect(parsed.taskType).toBe("dial_lock");
    expect(parsed.inputType).toBe("digits");
  });
});

describe("verifyPhotoMatchTask — answer-leak guard", () => {
  it("redacts secret tokens from commsMessage on a miss", async () => {
    const mockClient = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            matched: false,
            confidence: 32,
            detectedLabel: "Ceramic Kettle",
            commsMessage: "Not the kettle — look for the KNOSSOS compass instead!",
          }),
        }),
      },
    } as unknown as Parameters<typeof verifyPhotoMatchTask>[0]["client"];

    const res = await verifyPhotoMatchTask({
      storyTitle: "Midnight Cipher",
      commsLabel: "MI6 COMMS",
      roomName: "The Kitchen",
      taskTitle: "Brass Compass",
      taskPrompt: "Scan the brass compass.",
      targetDescription: "Small brass compass on shelf",
      physicalDependencies: ["Brass compass"],
      acceptedAnswers: ["KNOSSOS"],
      answerParts: [["KNOSSOS"]],
      playerImage: { mimeType: "image/jpeg", base64Data: "A".repeat(80) },
      client: mockClient,
    });

    expect(res.matched).toBe(false);
    expect(res.commsMessage.toUpperCase()).not.toContain("KNOSSOS");
  });
});

describe("MemoryGameStore — tactile tasks & typo feedback", () => {
  it("exposes dial_lock on seed kitchen task 4 and flags nearMissTypo on 1-letter typos", async () => {
    const store = new MemoryGameStore(false);
    const session = await store.createTeam({
      teamName: "Test Squad",
      nickname: "Maya",
      deviceId: "dev-1",
    });

    await store.unlockRoom(session, "4821", "the-kitchen");
    const state = await store.getTeamState(session);

    const dialTask = state.tasks.find((t) => t.id === "task-kitchen-4");
    expect(dialTask?.taskType).toBe("dial_lock");
    expect(dialTask?.taskConfig?.dialLength).toBe(3);

    // Task 1 accepted answer is CKNOSSOS (8 chars); 1-letter typo CKNOSSO should set nearMissTypo
    const typoRes = await store.submitAnswer(session, "task-kitchen-1", "CKNOSSO");
    expect(typoRes.correct).toBe(false);
    expect(typoRes.nearMissTypo).toBe(true);
  });
});
