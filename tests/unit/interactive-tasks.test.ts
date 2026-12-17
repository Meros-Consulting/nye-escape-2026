import { describe, expect, it } from "vitest";
import {
  hydrateDraftPuzzle,
  signWorkerRequest,
  verifyWorkerSignature,
} from "@/lib/ai-puzzle-worker";
import {
  DraftPuzzleSchema,
  generateRoomPuzzlesFromPhotos,
  parseModelJson,
  verifyPhotoMatchTask,
} from "@/lib/gemini";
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

describe("Background AI puzzle worker — HMAC signing & photo hydration", () => {
  it("verifies valid signatures and rejects tampered or expired ones", () => {
    const now = 1_797_528_000_000;
    const jobId = "11111111-2222-3333-4444-555555555555";
    const sig = signWorkerRequest(jobId, now);

    expect(verifyWorkerSignature(jobId, String(now), sig, now + 1000)).toBe(true);
    expect(verifyWorkerSignature(jobId, String(now), `${sig.slice(0, -2)}00`, now + 1000)).toBe(false);
    // Expired (> 5 min old)
    expect(verifyWorkerSignature(jobId, String(now), sig, now + 6 * 60_000)).toBe(false);
  });

  it("hydrates mediaClueDraft and referencePhotoIndex against stored photoUrls", () => {
    const parsed = DraftPuzzleSchema.parse({
      title: "Find the Brass Compass",
      prompt: "Locate and scan the brass compass.",
      inputType: "text",
      taskType: "photo_match",
      taskConfig: {
        photoTargetPrompt: "Small brass compass",
        photoTargetDescription: "Round brass compass on oak shelf",
        referencePhotoIndex: 1,
      },
      mediaClueDraft: {
        photoIndex: 0,
        box: [100, 150, 420, 480],
        filter: "evidence",
        caption: "Shelf Corner",
      },
      acceptedAnswers: ["PHOTO_VERIFIED"],
      hints: [
        { tier: 1, text: "Check the shelf.", penaltySeconds: 30 },
        { tier: 2, text: "Near the books.", penaltySeconds: 60 },
        { tier: 3, text: "Right side of shelf.", penaltySeconds: 120 },
      ],
    });

    const hydrated = hydrateDraftPuzzle(parsed, [
      "https://example.supabase.co/storage/v1/object/public/room-photos/p0.jpg",
      "https://example.supabase.co/storage/v1/object/public/room-photos/p1.jpg",
    ]);

    expect(hydrated.mediaClue?.photoUrl).toContain("p0.jpg");
    expect(hydrated.taskConfig?.referencePhotoUrl).toContain("p1.jpg");
  });

  it("repairs trailing commas and fails over cleanly when a model emits malformed JSON", async () => {
    expect(parseModelJson('Here you go: {"puzzles": [{"a": 1,}],}')).toEqual({
      puzzles: [{ a: 1 }],
    });

    let calls = 0;
    const mockClient = {
      models: {
        generateContent: async () => {
          calls += 1;
          if (calls === 1) {
            return { text: '{"puzzles": [{"title": "Broken "quote" JSON"}]}' };
          }
          return {
            text: JSON.stringify({
              puzzles: [
                {
                  title: "Recovered Clue",
                  prompt: "Find the brass lamp.",
                  inputType: "text",
                  taskType: "choice",
                  taskConfig: {
                    choices: [
                      { id: "A", label: "Brass Lamp" },
                      { id: "B", label: "Red Mug" },
                    ],
                  },
                  acceptedAnswers: ["A"],
                  hints: [
                    { tier: 1, text: "Check the corner.", penaltySeconds: 30 },
                    { tier: 2, text: "Look near the window.", penaltySeconds: 60 },
                    { tier: 3, text: "It is metallic.", penaltySeconds: 120 },
                  ],
                },
              ],
            }),
          };
        },
      },
    } as unknown as Parameters<typeof generateRoomPuzzlesFromPhotos>[0]["client"];

    const result = await generateRoomPuzzlesFromPhotos({
      roomName: "The Great Hall",
      images: [{ mimeType: "image/jpeg", base64Data: "A".repeat(80) }],
      client: mockClient,
    });

    expect(calls).toBe(2);
    expect(result.puzzles[0].title).toBe("Recovered Clue");
  });
});
