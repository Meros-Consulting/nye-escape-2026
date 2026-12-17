import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentConfig,
  type HttpRetryOptions,
} from "@google/genai";
import { z } from "zod";
import { getStoryArc } from "@/lib/story-engine";
import { normalizeAnswer } from "@/lib/normalize";
import type { StoryArcId, TaskDifficulty, TaskType } from "@/types/game";

export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
export const DEFAULT_FALLBACK_GEMINI_MODELS = [
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
] as const;

export const GEMINI_RETRY_OPTIONS: HttpRetryOptions = {
  attempts: 3,
  initialDelay: 1,
  maxDelay: 4,
};

const FAILOVER_ATTEMPT_TIMEOUT_MS = 10_000;
const FALLBACK_ATTEMPT_TIMEOUT_MS = 7_000;
const TOTAL_GENERATION_BUDGET_MS = 22_000;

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
  options?: { fastFailover?: boolean; timeoutMs?: number; retryAttempts?: number },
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

  if (options?.fastFailover || typeof options?.timeoutMs === "number") {
    const attempts = options.retryAttempts ?? 1;
    return {
      ...base,
      httpOptions: {
        timeout: options.timeoutMs ?? FAILOVER_ATTEMPT_TIMEOUT_MS,
        retryOptions:
          attempts > 1
            ? { attempts, initialDelay: 2, maxDelay: 5 }
            : { attempts: 1 },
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

export function parseModelJson(rawText: string): unknown {
  let cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  // Extract outermost JSON object if surrounded by prose
  const firstObj = cleaned.indexOf("{");
  const lastObj = cleaned.lastIndexOf("}");
  if (firstObj !== -1 && lastObj > firstObj) {
    cleaned = cleaned.slice(firstObj, lastObj + 1);
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    // Lightweight repair for trailing commas before } or ]
    const withoutTrailingCommas = cleaned.replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(withoutTrailingCommas);
  }
}

function isRecoverableOutputError(err: unknown): boolean {
  if (err instanceof SyntaxError || err instanceof z.ZodError) {
    return true;
  }
  const msg = err instanceof Error ? err.message : "";
  return /returned an empty response/i.test(msg);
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

export const DraftMediaClueSchema = z.object({
  photoIndex: z.coerce.number().int().min(0).max(5).default(0),
  box: z
    .tuple([
      z.coerce.number().min(0).max(1000),
      z.coerce.number().min(0).max(1000),
      z.coerce.number().min(0).max(1000),
      z.coerce.number().min(0).max(1000),
    ])
    .refine(([ymin, xmin, ymax, xmax]) => ymax > ymin + 20 && xmax > xmin + 20, {
      message: "Bounding box must have positive area",
    }),
  filter: z.enum(["evidence", "noir", "blueprint"]).catch("evidence"),
  caption: z.string().max(60).optional(),
});

export const DraftTaskConfigSchema = z
  .object({
    dialLength: z.coerce.number().int().min(3).max(4).optional(),
    dialLabels: z.array(z.string().max(18)).max(4).optional(),
    colorSwatches: z
      .array(
        z.object({
          id: z.string().min(1).max(24),
          label: z.string().min(1).max(24),
          hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).catch("#64748B"),
          symbol: z.string().max(4).optional(),
        }),
      )
      .max(8)
      .optional(),
    sequenceLength: z.coerce.number().int().min(3).max(6).optional(),
    choices: z
      .array(
        z.object({
          id: z.string().min(1).max(8),
          label: z.string().min(1).max(80),
          sublabel: z.string().max(80).optional(),
        }),
      )
      .max(5)
      .optional(),
    sequenceItems: z
      .array(
        z.object({
          id: z.string().min(1).max(24),
          label: z.string().min(1).max(60),
          sublabel: z.string().max(60).optional(),
        }),
      )
      .max(6)
      .optional(),
    photoTargetPrompt: z.string().max(180).optional(),
    photoTargetDescription: z.string().max(260).optional(),
    referencePhotoIndex: z.coerce.number().int().min(0).max(5).optional(),
  })
  .nullable()
  .optional();

export const DraftPuzzleSchema = z
  .object({
    title: z.string().min(1),
    prompt: z.string().min(5),
    inputType: z.enum(["text", "digits"]).catch("text"),
    taskType: z
      .enum([
        "text",
        "digits",
        "dial_lock",
        "color_sequence",
        "choice",
        "sequence",
        "photo_match",
      ])
      .optional(),
    taskConfig: DraftTaskConfigSchema,
    mediaClueDraft: DraftMediaClueSchema.nullable().optional(),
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
  })
  .transform((p) => {
    const resolvedTaskType: TaskType = p.taskType ?? p.inputType ?? "text";
    return {
      ...p,
      taskType: resolvedTaskType,
      inputType: (resolvedTaskType === "digits" || resolvedTaskType === "dial_lock"
        ? "digits"
        : "text") as "text" | "digits",
    };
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

const DIFFICULTY_GUIDANCE: Record<TaskDifficulty, string> = {
  family:
    "Difficulty: FAMILY / KIDS (ages 8+). Keep observation clues bright, playful, direct, and unmistakable. Favor Photo Hunts, Color Sequence Pads, and Multiple Choice over tricky ciphers.",
  party:
    "Difficulty: PARTY CASUAL. Brisk, social, satisfying clues guests can crack in 2–4 minutes while chatting with a drink in hand. Great mix of tactile locks, visual crops, and camera hunts.",
  enthusiast:
    "Difficulty: ESCAPE ENTHUSIASTS. Cleverer multi-object connections, subtle visual details, spatial ordering, and tighter evidence crops — still 100% fair and observable from permanent objects.",
};

export async function generateRoomPuzzlesFromPhotos(params: {
  roomName: string;
  roomSubtitle?: string | null;
  hostNotes?: string;
  storyId?: StoryArcId;
  difficulty?: TaskDifficulty;
  count?: number;
  steerNote?: string;
  existingTitles?: string[];
  /** Total wall-clock budget across model failover chain (default 22s sync; pass 90s+ in background workers) */
  totalBudgetMs?: number;
  /** Max timeout per model attempt (default 10s primary / 7s fallback; pass 20s in background workers) */
  attemptTimeoutMs?: number;
  /** Optional progress callback invoked before each model attempt */
  onModelAttempt?: (model: string, index: number, total: number) => void | Promise<void>;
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
  const difficulty: TaskDifficulty = params.difficulty ?? "party";
  const story = params.storyId ? getStoryArc(params.storyId) : null;
  const targetCount = params.count ?? 4;
  const isSingle = targetCount === 1;

  const instruction = `You are designing zero-prop, tactile physical observation puzzles for an in-home house escape room.
Room: ${params.roomName}${params.roomSubtitle ? ` (${params.roomSubtitle})` : ""}.
${story ? `Story Theme: ${story.title} (${story.genreBadge} — tone: ${story.tagline}). Weave light thematic flavor into titles and prompts while keeping physical instructions crystal clear.` : ""}
${DIFFICULTY_GUIDANCE[difficulty]}
${params.hostNotes ? `Host notes: ${params.hostNotes}` : ""}
${params.steerNote ? `Specific host request for this generation: ${params.steerNote}` : ""}
${params.existingTitles && params.existingTitles.length > 0 ? `Avoid duplicating these existing clues in the room: ${params.existingTitles.join(" | ")}` : ""}
You are given ${params.images.length} room photo(s) indexed 0 to ${Math.max(0, params.images.length - 1)}.

First mentally inventory the permanent physical objects, readable text, color runs, counts, and distinctive visual details in the photos.
Then create ${isSingle ? "exactly 1 fresh, distinct" : "3 to 5 varied"} observation puzzle(s) relying ONLY on permanent physical objects visible in the photos (artwork, books, signs, furniture, tiles, fixtures, appliances, permanent decor).

CRITICAL VARIETY RULES — DO NOT make every task a plain text box! Mix these tactile taskType mechanics:
1. "dial_lock": 3- or 4-wheel numeric combination dial (counts, dates, or multi-object digits). Set taskConfig: { dialLength: 3|4, dialLabels: ["SHORT", ...] } and acceptedAnswers: ["3427"].
2. "color_sequence": Tap 3-5 color swatches in order (e.g. book spines, mugs, tiles left-to-right). Set taskConfig: { sequenceLength: 4, colorSwatches: [{ id: "cobalt", label: "Cobalt", hex: "#2563EB", symbol: "■" }, ...] } (include 2 decoy swatches, 5-6 total) and acceptedAnswers: ["COBALT-AMBER-EMERALD-CRIMSON"].
3. "sequence": Tap 3-4 room landmarks in spatial/size order. Set taskConfig: { sequenceItems: [{ id: "lamp", label: "Brass Lamp", sublabel: "Near door" }, ...] } and acceptedAnswers: ["LAMP-PRINT-CHAIR-WINDOW"] (hyphen-joined item IDs in correct order).
4. "choice": Visual multiple choice with 4 crisp options (great for identifying artwork/objects without spelling ambiguity). Set taskConfig: { choices: [{ id: "A", label: "..." }, { id: "B", label: "..." }, { id: "C", label: "..." }, { id: "D", label: "..." }] } and acceptedAnswers: ["A"].
5. "photo_match": Live Camera Photo Hunt! Guests find a specific permanent object in the room and snap a photo of it to verify via Vision AI. Set taskConfig: { photoTargetPrompt: "Short non-spoiler hint of what to scan", photoTargetDescription: "Detailed visual description of the exact object in the host photo for Vision verification", referencePhotoIndex: 0 } and acceptedAnswers: ["PHOTO_VERIFIED"].
6. "text" or "digits": Classic short word/number input (use at most ONCE per room!).

PHOTO EVIDENCE CROPS (mediaClueDraft):
For at least ${isSingle ? "0–1" : "1–2"} puzzle(s), attach a "mediaClueDraft" pointing to a tight, recognizable detail in one of the host's photos using normalized [ymin, xmin, ymax, xmax] coordinates (0..1000 scale):
"mediaClueDraft": { "photoIndex": 0, "box": [200, 300, 520, 620], "filter": "evidence" | "noir" | "blueprint", "caption": "Recovered Frame" }
Guests will see this cropped snippet and zoom it out as they reveal hints!

General rules:
- Avoid perishable or movable items (food, drinks, coats, clutter).
- Include normalized answer variants in acceptedAnswers (for text tasks).
- Include answerParts as an array of synonym groups for partial matching (empty array for pure digit/choice/photo_match tasks).
- Provide exactly 3 progressive hints (tier 1: +30s gentle nudge, tier 2: +60s focused clue, tier 3: +120s strong clue).
- List physicalDependencies so the host can verify objects before guests arrive.
- Set needsCountVerification=true for ANY puzzle involving counting objects.
- Return strictly valid RFC 8259 JSON: use single quotes inside prompt/hint text and NEVER put unescaped double quotes inside JSON string values.

Return strict JSON matching:
{
  "puzzles": [
    {
      "title": "...",
      "prompt": "...",
      "inputType": "text" | "digits",
      "taskType": "text" | "digits" | "dial_lock" | "color_sequence" | "choice" | "sequence" | "photo_match",
      "taskConfig": { ... },
      "mediaClueDraft": { "photoIndex": 0, "box": [200, 300, 500, 600], "filter": "evidence", "caption": "Security Frame" } | null,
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
  const attemptErrors: string[] = [];
  const startedAt = Date.now();
  const totalBudgetMs = params.totalBudgetMs ?? TOTAL_GENERATION_BUDGET_MS;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const hasNextModel = i < models.length - 1;
    const elapsed = Date.now() - startedAt;
    const remainingBudget = totalBudgetMs - elapsed;

    // Only skip early when NOT on the final GA fallback model
    if (i > 0 && hasNextModel && remainingBudget < 2_500) {
      continue;
    }

    const attemptCap =
      params.attemptTimeoutMs ??
      (i === 0 ? FAILOVER_ATTEMPT_TIMEOUT_MS : FALLBACK_ATTEMPT_TIMEOUT_MS);
    const attemptTimeoutMs = hasNextModel
      ? Math.max(3_000, Math.min(attemptCap, remainingBudget))
      : Math.max(15_000, Math.min(35_000, Math.max(remainingBudget, 20_000)));

    await params.onModelAttempt?.(model, i, models.length);

    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: buildPuzzleGenerationConfig(model, {
          fastFailover: true,
          timeoutMs: attemptTimeoutMs,
          // Fast 1-shot failover on earlier models; allow 2 attempts on the final GA safety net in background mode
          retryAttempts: !hasNextModel && totalBudgetMs > 30_000 ? 2 : 1,
        }),
      });

      const rawText = response.text;
      if (!rawText) {
        throw new Error(`Gemini (${model}) returned an empty response.`);
      }

      const parsedJson = parseModelJson(rawText);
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
      attemptErrors.push(`${model}: ${extractGeminiErrorMessage(err)}`);
      const canFallback = isModelFallbackError(err) || isRecoverableOutputError(err);
      if (hasNextModel && canFallback) {
        continue;
      }
      if (i > 0 && canFallback) {
        break;
      }
      throw new Error(extractGeminiErrorMessage(err));
    }
  }

  throw new Error(
    `All configured Gemini models (${models.join(", ")}) were unavailable: ${attemptErrors.join(" | ") || extractGeminiErrorMessage(lastError)}`,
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

  const ai = createGeminiClient(apiKey, LIVE_GAMEPLAY_RETRY_OPTIONS);
  const models = getGeminiModelChain();

  const prompt = `You are a warm, calm house escape room host giving a brief 1-2 sentence nudge.
Task: ${params.taskTitle}
Clue: ${params.taskPrompt}
Team's recent wrong guesses: ${params.recentGuesses.join(", ") || "(none)"}
Accepted answers (SECRET - NEVER REVEAL OR SPELL OUT): ${params.acceptedAnswers.join(", ")}

Give a friendly 1-2 sentence nudge that helps them notice what they missed WITHOUT revealing any unguessed words, colours, or numbers from the answer.`;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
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
    } catch (err) {
      if (i < models.length - 1 && isModelFallbackError(err)) {
        continue;
      }
      return params.fallbackHint;
    }
  }
  return params.fallbackHint;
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

  const models = getGeminiModelChain();
  for (let i = 0; i < models.length; i++) {
    const activeModel = models[i];
    try {
      const response = await ai.models.generateContent({
        model: activeModel,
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
        model: activeModel,
      };
    } catch (err) {
      if (i < models.length - 1 && isModelFallbackError(err)) {
        continue;
      }
      return {
        classification: "warm",
        signalStrength: 48,
        detectedLabel: "Optical Interference",
        commsSpeaker: params.commsLabel,
        commsMessage:
          "Sensor static on that frame — hold steady in good light and tap Scan Object again.",
        model: activeModel,
      };
    }
  }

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

export const PhotoMatchVerifySchema = z.object({
  matched: z.boolean().catch(false),
  confidence: z.coerce.number().int().min(0).max(100).catch(20),
  detectedLabel: z.string().min(1).max(60).catch("Scanned Object"),
  commsMessage: z
    .string()
    .min(3)
    .max(220)
    .catch("Keep sweeping the room — look closely at the clue details."),
});

export async function verifyPhotoMatchTask(params: {
  storyTitle: string;
  commsLabel: string;
  roomName: string;
  taskTitle: string;
  taskPrompt: string;
  targetDescription: string;
  physicalDependencies: readonly string[];
  acceptedAnswers: readonly string[];
  answerParts: readonly (readonly string[])[];
  playerImage: { mimeType: string; base64Data: string };
  referenceImage?: { mimeType: string; base64Data: string } | null;
  client?: GenerateContentClient;
}): Promise<{
  matched: boolean;
  confidence: number;
  detectedLabel: string;
  commsSpeaker: string;
  commsMessage: string;
  model: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  const models = getGeminiModelChain();

  // Solo/Demo fallback without GEMINI_API_KEY: allow testing the photo-match mechanic smoothly
  if (!apiKey && !params.client) {
    return {
      matched: true,
      confidence: 94,
      detectedLabel: "Demo Optic Lock",
      commsSpeaker: params.commsLabel,
      commsMessage: `Demo mode verified "${params.taskTitle}"! Add GEMINI_API_KEY for live Vision verification.`,
      model: models[0] ?? DEFAULT_GEMINI_MODEL,
    };
  }

  const ai = params.client ?? createGeminiClient(apiKey!, LIVE_GAMEPLAY_RETRY_OPTIONS);

  const instruction = `You are verifying a live Camera Photo Hunt puzzle in a house escape room.
Story theme: ${params.storyTitle} (Comms: ${params.commsLabel})
Room: ${params.roomName}
Task: ${params.taskTitle}
Clue shown to guests: ${params.taskPrompt}
TARGET OBJECT TO MATCH: ${params.targetDescription || params.physicalDependencies.join(" | ") || params.taskPrompt}

Image 1 is the guest's LIVE camera photo.${params.referenceImage ? " Image 2 is the host's reference room photo containing the target object." : ""}
Decide whether the guest is clearly photographing the target object described above:
- matched = true (confidence >= 75): The target object is clearly visible and centered/featured in the guest's photo. Celebrate in-character in 1 punchy sentence!
- matched = false (confidence < 75): They photographed the wrong object or it's too blurry/far. Briefly name what they photographed and give a playful 1-sentence directional nudge WITHOUT spoiling any secret answer words.

Return strict JSON:
{
  "matched": true | false,
  "confidence": 0-100,
  "detectedLabel": "2-4 word label of what the guest photographed",
  "commsMessage": "1-2 short punchy in-character sentences (max 160 chars)"
}`;

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [
    { text: instruction },
    {
      inlineData: {
        mimeType: params.playerImage.mimeType,
        data: params.playerImage.base64Data,
      },
    },
  ];
  if (params.referenceImage) {
    parts.push({
      inlineData: {
        mimeType: params.referenceImage.mimeType,
        data: params.referenceImage.base64Data,
      },
    });
  }

  for (let i = 0; i < models.length; i++) {
    const activeModel = models[i];
    try {
      const response = await ai.models.generateContent({
        model: activeModel,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          temperature: 0.25,
          maxOutputTokens: 220,
        },
      });

      const raw = (response.text || "")
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");

      const parsed = PhotoMatchVerifySchema.parse(JSON.parse(raw || "{}"));
      const isMatch = parsed.matched && parsed.confidence >= 70;

      // On misses, ensure commsMessage never leaks secrets
      const msgCheck = isMatch
        ? { safe: true, text: parsed.commsMessage.trim() }
        : filterAnswerLeak(
            parsed.commsMessage,
            params.acceptedAnswers,
            params.answerParts,
            [],
          );

      return {
        matched: isMatch,
        confidence: parsed.confidence,
        detectedLabel: parsed.detectedLabel,
        commsSpeaker: params.commsLabel,
        commsMessage: msgCheck.safe
          ? msgCheck.text
          : "Not quite the right target yet — sweep the room and frame the clue's object clearly.",
        model: activeModel,
      };
    } catch (err) {
      if (i < models.length - 1 && isModelFallbackError(err)) {
        continue;
      }
      return {
        matched: false,
        confidence: 0,
        detectedLabel: "Camera Static",
        commsSpeaker: params.commsLabel,
        commsMessage:
          "Optic interference on that shot — hold steady in good light and tap Snap to Verify again.",
        model: activeModel,
      };
    }
  }

  return {
    matched: false,
    confidence: 0,
    detectedLabel: "Camera Static",
    commsSpeaker: params.commsLabel,
    commsMessage:
      "Optic interference on that shot — hold steady in good light and tap Snap to Verify again.",
    model: models[0] ?? DEFAULT_GEMINI_MODEL,
  };
}
