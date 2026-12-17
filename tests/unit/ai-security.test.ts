import { ThinkingLevel } from "@google/genai";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkAdminPinRateLimit,
  clearFailedAdminPin,
  createAdminSessionToken,
  isPinValid,
  recordFailedAdminPin,
  verifyAdminSessionToken,
} from "@/lib/admin-auth";
import {
  buildPuzzleGenerationConfig,
  createGeminiClient,
  DraftPuzzleListSchema,
  filterAnswerLeak,
  GEMINI_RETRY_OPTIONS,
  generateRoomPuzzlesFromPhotos,
  getGeminiModelChain,
} from "@/lib/gemini";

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

describe("Gemini model resilience: retries, thinkingConfig & fallback chain", () => {
  const originalModel = process.env.GEMINI_MODEL;
  const originalFallbacks = process.env.GEMINI_FALLBACK_MODELS;

  afterEach(() => {
    if (originalModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalModel;

    if (originalFallbacks === undefined) delete process.env.GEMINI_FALLBACK_MODELS;
    else process.env.GEMINI_FALLBACK_MODELS = originalFallbacks;
  });

  it("configures bounded backoff retries on GoogleGenAI client", () => {
    expect(GEMINI_RETRY_OPTIONS).toEqual({
      attempts: 3,
      initialDelay: 1,
      maxDelay: 4,
    });
    const client = createGeminiClient("test-api-key") as unknown as {
      apiClient: { clientOptions: { httpOptions?: { retryOptions?: unknown } } };
    };
    expect(client.apiClient.clientOptions.httpOptions?.retryOptions).toEqual(
      GEMINI_RETRY_OPTIONS,
    );
  });

  it("uses ThinkingLevel.LOW for Gemini 3+ models and thinkingBudget for Gemini 2.5", () => {
    const g4 = buildPuzzleGenerationConfig("gemini-4-hydrogen");
    expect(g4.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.LOW });
    expect(g4.thinkingConfig).not.toHaveProperty("thinkingBudget");

    const g36 = buildPuzzleGenerationConfig("gemini-3.6-flash", {
      fastFailover: true,
    });
    expect(g36.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.LOW });
    expect(g36.httpOptions).toEqual({
      timeout: 10_000,
      retryOptions: { attempts: 1 },
    });

    const g25 = buildPuzzleGenerationConfig("gemini-2.5-flash");
    expect(g25.thinkingConfig).toEqual({ thinkingBudget: 512 });
  });

  it("builds deduplicated fallback chains and supports GEMINI_FALLBACK_MODELS overrides", () => {
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODELS;
    expect(getGeminiModelChain()).toEqual([
      "gemini-4-hydrogen",
      "gemini-3.6-flash",
      "gemini-3.5-flash",
      "gemini-3.5-flash-lite",
      "gemini-2.5-flash",
    ]);

    process.env.GEMINI_MODEL = "gemini-3.5-flash";
    expect(getGeminiModelChain()).toEqual([
      "gemini-3.5-flash",
      "gemini-3.6-flash",
      "gemini-3.5-flash-lite",
      "gemini-2.5-flash",
    ]);

    process.env.GEMINI_MODEL = "gemini-4-hydrogen";
    process.env.GEMINI_FALLBACK_MODELS = "gemini-3.6-flash, gemini-3.5-flash-lite";
    expect(getGeminiModelChain()).toEqual([
      "gemini-4-hydrogen",
      "gemini-3.6-flash",
      "gemini-3.5-flash-lite",
    ]);

    process.env.GEMINI_FALLBACK_MODELS = "none";
    expect(getGeminiModelChain()).toEqual(["gemini-4-hydrogen"]);
  });

  const validDraftJson = JSON.stringify({
    puzzles: [
      {
        title: "Bookshelf Cipher",
        prompt: "Read the top spine word.",
        inputType: "text",
        acceptedAnswers: ["ATLAS"],
        hints: [{ tier: 1, text: "Check the top shelf.", penaltySeconds: 30 }],
      },
    ],
  });

  it("falls back to gemini-3.6-flash when primary returns 503 or times out", async () => {
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODELS;

    const generateContent = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(
          new Error(
            JSON.stringify({
              error: {
                code: 503,
                message: "This model is currently experiencing high demand.",
                status: "UNAVAILABLE",
              },
            }),
          ),
          { status: 503 },
        ),
      )
      .mockResolvedValueOnce({ text: validDraftJson });

    const result = await generateRoomPuzzlesFromPhotos({
      roomName: "The Great Hall",
      images: [{ mimeType: "image/jpeg", base64Data: "abc123" }],
      client: { models: { generateContent } as never },
    });

    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(generateContent.mock.calls[0][0].model).toBe("gemini-4-hydrogen");
    expect(generateContent.mock.calls[0][0].config.thinkingConfig).toEqual({
      thinkingLevel: ThinkingLevel.LOW,
    });
    expect(generateContent.mock.calls[1][0].model).toBe("gemini-3.6-flash");
    expect(result.model).toBe("gemini-3.6-flash");
    expect(result.puzzles).toHaveLength(1);
    expect(result.puzzles[0].title).toBe("Bookshelf Cipher");
  });

  it("fails fast without falling back on 401/403 authentication errors", async () => {
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODELS;

    const generateContent = vi.fn().mockRejectedValueOnce(
      Object.assign(
        new Error(
          JSON.stringify({
            error: {
              code: 403,
              message: "API key not valid.",
              status: "PERMISSION_DENIED",
            },
          }),
        ),
        { status: 403 },
      ),
    );

    await expect(
      generateRoomPuzzlesFromPhotos({
        roomName: "Kitchen",
        images: [{ mimeType: "image/jpeg", base64Data: "abc123" }],
        client: { models: { generateContent } as never },
      }),
    ).rejects.toThrow("API key not valid. (403)");

    expect(generateContent).toHaveBeenCalledTimes(1);
  });
});
