import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentConfig,
  type HttpRetryOptions,
} from "@google/genai";
import { z } from "zod";
import { normalizeAnswer } from "@/lib/normalize";

export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
export const DEFAULT_FALLBACK_GEMINI_MODELS = [
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
] as const;

export const GEMINI_RETRY_OPTIONS: HttpRetryOptions = {
  attempts: 3,
  initialDelay: 1,
  maxDelay: 4,
};

const FAILOVER_ATTEMPT_TIMEOUT_MS = 10_000;

const LIVE_GAMEPLAY_RETRY_OPTIONS: HttpRetryOptions = {
  attempts: 2,
  initialDelay: 0.5,
  maxDelay: 1.5,
};

export function getGeminiModel(): string {
  return (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
}

export function getGeminiFallbackModels(): string[] {
  const raw = process.env.GEMINI_FALLBACK_MODELS?.trim();
  if (!raw) {
    return [...DEFAULT_FALLBACK_GEMINI_MODELS];
  }
  if (raw.toLowerCase() === "none") {
    return [];
  }
  return raw
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

export function getGeminiModelChain(): string[] {
  const primary = getGeminiModel();
  const seen = new Set<string>([primary]);
  const chain = [primary];
  for (const candidate of getGeminiFallbackModels()) {
    if (!seen.has(candidate)) {
      seen.add(candidate);
      chain.push(candidate);
    }
  }
  return chain;
}

export function createGeminiClient(
  apiKey: string,
  retryOptions: HttpRetryOptions = GEMINI_RETRY_OPTIONS,
): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      retryOptions,
    },
  });
}

export function usesThinkingLevel(model: string): boolean {
  const match = model.trim().toLowerCase().match(/^gemini-(\d+)(?:\.|\b|-)/);
  if (!match) return false;
  return Number(match[1]) >= 3;
}

export function buildPuzzleGenerationConfig(
  model: string,
  options?: { fastFailover?: boolean },
): GenerateContentConfig {
  const base: GenerateContentConfig = usesThinkingLevel(model)
    ? {
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      }
    : {
        responseMimeType: "application/json",
        temperature: 0.4,
        thinkingConfig: { thinkingBudget: 512 },
      };

  if (options?.fastFailover) {
    return {
      ...base,
      httpOptions: {
        timeout: FAILOVER_ATTEMPT_TIMEOUT_MS,
        retryOptions: { attempts: 1 },
      },
    };
  }
  return base;
}

const FALLBACK_HTTP_STATUSES = new Set([404, 408, 429, 500, 502, 503, 504]);

export function extractGeminiErrorMessage(err: unknown): string {
  if (!(err instanceof Error)) {
    return "Unknown Gemini API error.";
  }
  const raw = err.message.trim();
  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: string; status?: string; code?: number };
    };
    if (parsed?.error?.message) {
      const code = parsed.error.code ? ` (${parsed.error.code})` : "";
      return `${parsed.error.message}${code}`;
    }
  } catch {
    // Not a JSON-encoded error body
  }
  return raw || "Gemini request failed.";
}

export function isModelFallbackError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const errName = (err as { name?: unknown }).name;
  if (errName === "AbortError" || errName === "TimeoutError") {
    return true;
  }

  const maybeStatus =
    (err as { status?: unknown }).status ??
    (err as { statusCode?: unknown }).statusCode ??
    (err as { code?: unknown }).code;

  if (typeof maybeStatus === "number") {
    if (maybeStatus === 401 || maybeStatus === 403 || maybeStatus === 400) {
      return false;
    }
    if (FALLBACK_HTTP_STATUSES.has(maybeStatus)) {
      return true;
    }
  }

  const msg = err instanceof Error ? err.message : String(err);
  return /unavailable|overloaded|high demand|resource_exhausted|not_found|deadline_exceeded|timed?\s*out|aborted|\b(404|408|429|500|502|503|504)\b/i.test(
    msg,
  );
}

export const DraftHintSchema = z.object({
  tier: z.coerce.number().int().min(1).max(3).transform((v) => v as 1 | 2 | 3),
  text: z.string().min(1),
  penaltySeconds: z.coerce.number().int().min(0).max(300).default(30),
});

export const DraftPuzzleSchema = z.object({
  title: z.string().min(1),
  prompt: z.string().min(5),
  inputType: z.enum(["text", "digits"]).catch("text"),
  placeholder: z.string().optional().default(""),
  formatHint: z.string().optional().default(""),
  acceptedAnswers: z.array(z.coerce.string().min(1)).min(1),
  answerParts: z.array(z.array(z.coerce.string().min(1))).optional().default([]),
  hints: z
    .array(DraftHintSchema)
    .min(1)
    .transform((arr) => {
      const defaults = [30, 60, 120];
      const out = arr.slice(0, 3).map((h, i) => ({
        tier: (i + 1) as 1 | 2 | 3,
        text: h.text,
        penaltySeconds: h.penaltySeconds || defaults[i],
      }));
      while (out.length < 3) {
        const idx = out.length;
        out.push({
          tier: (idx + 1) as 1 | 2 | 3,
          text: out[out.length - 1]?.text || "Look closely around the room.",
          penaltySeconds: defaults[idx],
        });
      }
      return out;
    }),
  physicalDependencies: z.array(z.string()).optional().default([]),
  needsCountVerification: z.boolean().optional().default(false),
});

export const DraftPuzzleListSchema = z.object({
  puzzles: z.array(DraftPuzzleSchema).min(1).max(6),
});

export type DraftPuzzle = z.infer<typeof DraftPuzzleSchema>;

/**
 * Server-side post-filter ensuring an AI nudge NEVER leaks answer tokens
 * that the team hasn't already guessed themselves.
 */
export function filterAnswerLeak(
  nudgeText: string,
  acceptedAnswers: readonly string[],
  answerParts: readonly (readonly string[])[],
  recentGuesses: readonly string[],
): { safe: boolean; text: string } {
  const normalizedNudge = normalizeAnswer(nudgeText);
  if (!normalizedNudge) {
    return { safe: false, text: "" };
  }

  const normalizedGuesses = recentGuesses.map(normalizeAnswer);

  // Build candidate secret tokens (>= 3 chars, or exact full answers)
  const secretTokens = new Set<string>();
  for (const ans of acceptedAnswers) {
    const norm = normalizeAnswer(ans);
    if (norm.length >= 2) secretTokens.add(norm);
  }
  for (const group of answerParts) {
    for (const part of group) {
      const norm = normalizeAnswer(part);
      if (norm.length >= 3) secretTokens.add(norm);
    }
  }

  for (const token of secretTokens) {
    const alreadyGuessed = normalizedGuesses.some((g) => g.includes(token));
    if (!alreadyGuessed && normalizedNudge.includes(token)) {
      return { safe: false, text: "" };
    }
  }

  return { safe: true, text: nudgeText.trim() };
}

export interface GenerateContentClient {
  models: {
    generateContent: GoogleGenAI["models"]["generateContent"];
  };
}

export async function generateRoomPuzzlesFromPhotos(params: {
  roomName: string;
  roomSubtitle?: string | null;
  hostNotes?: string;
  images: { mimeType: string; base64Data: string }[];
  client?: GenerateContentClient;
}): Promise<{ puzzles: DraftPuzzle[]; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey && !params.client) {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add it to .env.local or Netlify env vars.",
    );
  }

  const ai = params.client ?? createGeminiClient(apiKey!);
  const models = getGeminiModelChain();

  const instruction = `You are designing zero-prop physical observation puzzles for a New Year's Eve house escape room.
Room: ${params.roomName}${params.roomSubtitle ? ` (${params.roomSubtitle})` : ""}.
${params.hostNotes ? `Host notes: ${params.hostNotes}` : ""}

Analyze the attached room photos and create 3 to 5 clever, family-friendly observation puzzles that rely ONLY on permanent physical objects visible in the photos (signs, books, artwork, furniture details, colours, counts).
Rules:
- Avoid perishable items (food, drinks, coats) that might move on party night.
- Include normalized answer variants in acceptedAnswers (e.g. with/without spaces or synonyms like ORANGE/RED).
- Include answerParts as an array of synonym groups for deterministic partial matching (empty array for pure digit locks).
- Provide exactly 3 progressive hints (tier 1: +30s gentle nudge, tier 2: +60s focused clue, tier 3: +120s strong clue without giving away a 3-digit lock outright).
- List physicalDependencies so the host can verify objects before guests arrive.
- Set needsCountVerification=true for ANY puzzle that involves counting objects (vision models can miscount; the host will verify in person).

Return strict JSON matching:
{
  "puzzles": [
    {
      "title": "...",
      "prompt": "...",
      "inputType": "text" | "digits",
      "placeholder": "...",
      "formatHint": "...",
      "acceptedAnswers": ["..."],
      "answerParts": [["..."]],
      "hints": [
        {"tier": 1, "text": "...", "penaltySeconds": 30},
        {"tier": 2, "text": "...", "penaltySeconds": 60},
        {"tier": 3, "text": "...", "penaltySeconds": 120}
      ],
      "physicalDependencies": ["..."],
      "needsCountVerification": false
    }
  ]
}`;

  const parts = [
    { text: instruction },
    ...params.images.map((img) => ({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64Data,
      },
    })),
  ];

  let lastError: unknown;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const hasNextModel = i < models.length - 1;

    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: buildPuzzleGenerationConfig(model, {
          fastFailover: hasNextModel,
        }),
      });

      const rawText = response.text;
      if (!rawText) {
        throw new Error(`Gemini (${model}) returned an empty response.`);
      }

      // Strip optional markdown JSON fences if the model included them
      const cleaned = rawText
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");

      const parsedJson = JSON.parse(cleaned);
      const normalizedRoot = Array.isArray(parsedJson)
        ? { puzzles: parsedJson }
        : parsedJson;
      const validated = DraftPuzzleListSchema.parse(normalizedRoot);
      return {
        puzzles: validated.puzzles,
        model,
      };
    } catch (err) {
      lastError = err;
      if (hasNextModel && isModelFallbackError(err)) {
        continue;
      }
      if (i > 0 && isModelFallbackError(err)) {
        break;
      }
      throw new Error(extractGeminiErrorMessage(err));
    }
  }

  throw new Error(
    `All configured Gemini models (${models.join(", ")}) were unavailable: ${extractGeminiErrorMessage(lastError)}`,
  );
}

export async function generateSafeSmartNudge(params: {
  taskTitle: string;
  taskPrompt: string;
  acceptedAnswers: readonly string[];
  answerParts: readonly (readonly string[])[];
  recentGuesses: readonly string[];
  fallbackHint: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return params.fallbackHint;
  }

  try {
    const ai = createGeminiClient(apiKey, LIVE_GAMEPLAY_RETRY_OPTIONS);
    const model = getGeminiModel();

    const prompt = `You are a warm, calm New Year's Eve escape room host giving a brief 1-2 sentence nudge.
Task: ${params.taskTitle}
Clue: ${params.taskPrompt}
Team's recent wrong guesses: ${params.recentGuesses.join(", ") || "(none)"}
Accepted answers (SECRET - NEVER REVEAL OR SPELL OUT): ${params.acceptedAnswers.join(", ")}

Give a friendly 1-2 sentence nudge that helps them notice what they missed WITHOUT revealing any unguessed words, colours, or numbers from the answer.`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: { temperature: 0.5, maxOutputTokens: 120 },
    });

    const candidate = response.text?.trim() || "";
    const checked = filterAnswerLeak(
      candidate,
      params.acceptedAnswers,
      params.answerParts,
      params.recentGuesses,
    );

    return checked.safe ? checked.text : params.fallbackHint;
  } catch {
    return params.fallbackHint;
  }
}

export const ArScanResponseSchema = z.object({
  classification: z.enum(["hot", "warm", "cold"]).catch("cold"),
  signalStrength: z.coerce.number().int().min(0).max(100).catch(18),
  detectedLabel: z.string().min(1).max(60).catch("Household Object"),
  commsMessage: z
    .string()
    .min(3)
    .max(220)
    .catch("No active mission trace detected on this surface. Keep sweeping."),
});

export async function analyzeArObjectScan(params: {
  storyTitle: string;
  commsLabel: string;
  roomName: string;
  taskTitle: string;
  taskPrompt: string;
  physicalDependencies: readonly string[];
  acceptedAnswers: readonly string[];
  answerParts: readonly (readonly string[])[];
  mimeType: string;
  base64Data: string;
}): Promise<{
  classification: "hot" | "warm" | "cold";
  signalStrength: number;
  detectedLabel: string;
  commsSpeaker: string;
  commsMessage: string;
  model: string;
}> {
  const model = getGeminiModel();
  const apiKey = process.env.GEMINI_API_KEY;

  // Graceful fallback when running Solo/Demo without GEMINI_API_KEY
  if (!apiKey) {
    return {
      classification: "warm",
      signalStrength: 62,
      detectedLabel: "Local Sensor Sweep",
      commsSpeaker: params.commsLabel,
      commsMessage: `Demo Optic online in ${params.roomName}. Add GEMINI_API_KEY to enable live ${DEFAULT_GEMINI_MODEL} object recognition on camera frames!`,
      model,
    };
  }

  const ai = createGeminiClient(apiKey, LIVE_GAMEPLAY_RETRY_OPTIONS);

  const instruction = `You are the in-world augmented-reality field scanner for an indoor house escape room.
Story theme: ${params.storyTitle} (Comms channel: ${params.commsLabel})
Current room: ${params.roomName}
Active clue title: ${params.taskTitle}
Active clue prompt: ${params.taskPrompt}
Physical objects relevant to solving this clue: ${
    params.physicalDependencies.length > 0
      ? params.physicalDependencies.join(" | ")
      : "(inferred from the clue prompt)"
  }
SECRET ACCEPTED ANSWERS (NEVER REVEAL, QUOTE, OR SPELL OUT ANY WORD, COLOUR, OR NUMBER FROM THIS): ${params.acceptedAnswers.join(", ")}

Look at the player's live phone camera frame and determine whether they are pointing their phone at an object relevant to the active clue:
- "hot" (signalStrength 80-98): Directly looking at one of the clue's key physical objects! Confirm they found an important target in-character and encourage closer inspection WITHOUT naming the secret answer words, colours, or counts.
- "warm" (signalStrength 45-79): Looking in the right area/fixture (e.g. fridge door, cooker area, window frame) or partially framed, nudging them slightly closer.
- "cold" (signalStrength 5-35): Looking at an unrelated object or wall. Identify what you see briefly and playfully tell them in-character to keep sweeping the room.

Return strict JSON:
{
  "classification": "hot" | "warm" | "cold",
  "signalStrength": 88,
  "detectedLabel": "Short 2-4 word noun phrase of what camera sees (no secret answers!)",
  "commsMessage": "1-2 short punchy in-character sentences (max 160 chars, NEVER include secret answer tokens)"
}`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { text: instruction },
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.base64Data,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.35,
        maxOutputTokens: 220,
      },
    });

    const raw = (response.text || "")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "");

    const parsed = ArScanResponseSchema.parse(JSON.parse(raw || "{}"));

    // Post-filter both detectedLabel and commsMessage so answers never leak
    const labelCheck = filterAnswerLeak(
      parsed.detectedLabel,
      params.acceptedAnswers,
      params.answerParts,
      [],
    );
    const msgCheck = filterAnswerLeak(
      parsed.commsMessage,
      params.acceptedAnswers,
      params.answerParts,
      [],
    );

    const safeLabel = labelCheck.safe
      ? parsed.detectedLabel
      : parsed.classification === "hot"
        ? "Target Anomaly Locked"
        : "Scanned Surface";

    const safeMessage = msgCheck.safe
      ? msgCheck.text
      : parsed.classification === "hot"
        ? "Strong anomaly signature locked right in front of your lens! Inspect its details carefully to crack the clue."
        : "Faint trace nearby — adjust your angle and check the active clue details.";

    return {
      classification: parsed.classification,
      signalStrength: parsed.signalStrength,
      detectedLabel: safeLabel,
      commsSpeaker: params.commsLabel,
      commsMessage: safeMessage,
      model,
    };
  } catch {
    return {
      classification: "warm",
      signalStrength: 48,
      detectedLabel: "Optical Interference",
      commsSpeaker: params.commsLabel,
      commsMessage:
        "Sensor static on that frame — hold steady in good light and tap Scan Object again.",
      model,
    };
  }
}
