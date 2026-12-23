import { createHmac, timingSafeEqual } from "node:crypto";
import { generateRoomPuzzlesFromPhotos, type DraftPuzzle } from "@/lib/gemini";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import type {
  StoryArcId,
  TaskConfig,
  TaskDifficulty,
  TaskMediaClue,
} from "@/types/game";

export interface HydratedDraftPuzzle {
  title: string;
  prompt: string;
  inputType: "text" | "digits";
  taskType: DraftPuzzle["taskType"];
  taskConfig: TaskConfig | null;
  mediaClue: TaskMediaClue | null;
  placeholder: string;
  formatHint: string;
  acceptedAnswers: string[];
  answerParts: string[][];
  hints: DraftPuzzle["hints"];
  physicalDependencies: string[];
  needsCountVerification: boolean;
}

export interface PuzzleWorkerPayload {
  jobId: string;
  roomId: string;
  roomName: string;
  roomSubtitle?: string | null;
  hostNotes?: string;
  storyId?: StoryArcId;
  difficulty: TaskDifficulty;
  mode: "replace_all" | "replace_one" | "append";
  replaceTaskId?: string;
  steerNote?: string;
  existingTitles?: string[];
  photoUrls: string[];
}

function getWorkerSigningSecret(): string {
  return (
    process.env.INTERNAL_WORKER_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.GEMINI_API_KEY ||
    "dev-worker-fallback-secret"
  );
}

export function signWorkerRequest(jobId: string, timestampMs: number): string {
  return createHmac("sha256", getWorkerSigningSecret())
    .update(`${jobId}:${timestampMs}`)
    .digest("hex");
}

export function verifyWorkerSignature(
  jobId: string,
  timestampRaw: string | null,
  signatureHex: string | null,
  nowMs = Date.now(),
): boolean {
  if (!jobId || !timestampRaw || !signatureHex) return false;
  const ts = Number(timestampRaw);
  if (!Number.isFinite(ts) || Math.abs(nowMs - ts) > 5 * 60_000) {
    return false;
  }
  const expected = signWorkerRequest(jobId, ts);
  try {
    const a = Buffer.from(signatureHex, "hex");
    const b = Buffer.from(expected, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function isAllowedStorageUrl(url: string): boolean {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return false;
  try {
    const target = new URL(url);
    const allowed = new URL(base);
    return (
      target.origin === allowed.origin &&
      target.pathname.startsWith("/storage/v1/object/public/room-photos/")
    );
  } catch {
    return false;
  }
}

export async function fetchStoredPhotoAsInline(
  url: string,
  timeoutMs = 10_000,
): Promise<{ mimeType: string; base64Data: string }> {
  if (!isAllowedStorageUrl(url)) {
    throw new Error("Photo URL must come from the room-photos storage bucket.");
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    throw new Error(`Could not read stored photo (HTTP ${res.status}).`);
  }
  const contentType = res.headers.get("content-type") || "image/jpeg";
  const mimeType = /^image\/(jpeg|png|webp)/.test(contentType)
    ? contentType.split(";")[0]
    : "image/jpeg";
  const arr = await res.arrayBuffer();
  return {
    mimeType,
    base64Data: Buffer.from(arr).toString("base64"),
  };
}

export function hydrateDraftPuzzle(
  p: DraftPuzzle,
  photoUrls: string[],
): HydratedDraftPuzzle {
  let mediaClue: TaskMediaClue | null = null;
  if (p.mediaClueDraft && photoUrls.length > 0) {
    const idx = Math.min(
      Math.max(0, p.mediaClueDraft.photoIndex),
      photoUrls.length - 1,
    );
    const url = photoUrls[idx];
    if (url) {
      mediaClue = {
        photoUrl: url,
        box: p.mediaClueDraft.box,
        filter: p.mediaClueDraft.filter ?? "evidence",
        caption: p.mediaClueDraft.caption,
      };
    }
  }

  let taskConfig: TaskConfig | null = null;
  if (p.taskConfig) {
    const { referencePhotoIndex, ...rest } = p.taskConfig;
    const refUrl =
      typeof referencePhotoIndex === "number" && photoUrls.length > 0
        ? photoUrls[Math.min(Math.max(0, referencePhotoIndex), photoUrls.length - 1)]
        : undefined;
    taskConfig = {
      ...rest,
      ...(refUrl ? { referencePhotoUrl: refUrl } : {}),
    };
  }

  return {
    title: p.title,
    prompt: p.prompt,
    inputType: p.inputType,
    taskType: p.taskType,
    taskConfig,
    mediaClue,
    placeholder: p.placeholder || "",
    formatHint: p.formatHint || "",
    acceptedAnswers: p.acceptedAnswers ?? [],
    answerParts: p.answerParts ?? [],
    hints: p.hints ?? [],
    physicalDependencies: p.physicalDependencies ?? [],
    needsCountVerification: Boolean(p.needsCountVerification),
  };
}

export async function saveHydratedPuzzlesToRoom(params: {
  roomId: string;
  storyId?: StoryArcId | null;
  mode: "replace_all" | "replace_one" | "append";
  replaceTaskId?: string;
  puzzles: HydratedDraftPuzzle[];
}): Promise<void> {
  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    throw new Error("Supabase service client is not configured.");
  }

  const { roomId, storyId = null, mode, replaceTaskId, puzzles } = params;

  const toRow = (p: HydratedDraftPuzzle, sortOrder: number) => ({
    room_id: roomId,
    story_id: storyId,
    sort_order: sortOrder,
    status: "draft" as const,
    title: p.title,
    prompt: p.prompt,
    input_type: p.inputType,
    task_type: p.taskType,
    task_config: p.taskConfig,
    media_clue: p.mediaClue,
    placeholder: p.placeholder,
    format_hint: p.formatHint,
    accepted_answers: p.acceptedAnswers,
    answer_parts: p.answerParts,
    hints: p.hints,
    physical_dependencies: p.needsCountVerification
      ? ["⚠ Verify exact count in room", ...p.physicalDependencies]
      : p.physicalDependencies,
  });

  if (mode === "replace_one" && replaceTaskId && puzzles[0]) {
    const row = toRow(puzzles[0], 1);
    const { room_id: _r, story_id: _st, sort_order: _s, ...updatable } = row;
    const { error: updErr } = await supabase
      .from("tasks")
      .update(updatable)
      .eq("id", replaceTaskId)
      .eq("room_id", roomId);
    if (updErr) {
      throw new Error(`Generated clue, but failed to update task: ${updErr.message}`);
    }
    return;
  }

  if (mode === "append" && puzzles[0]) {
    let existingQuery = supabase
      .from("tasks")
      .select("sort_order")
      .eq("room_id", roomId);
    existingQuery =
      storyId === null
        ? existingQuery.is("story_id", null)
        : existingQuery.eq("story_id", storyId);
    const { data: existing } = await existingQuery;
    const nextOrder =
      Math.max(0, ...(existing ?? []).map((r) => Number(r.sort_order) || 0)) + 1;
    const { error: insErr } = await supabase
      .from("tasks")
      .insert(toRow(puzzles[0], nextOrder));
    if (insErr) {
      throw new Error(`Generated clue, but failed to append task: ${insErr.message}`);
    }
    return;
  }

  let deleteQuery = supabase.from("tasks").delete().eq("room_id", roomId);
  deleteQuery =
    storyId === null
      ? deleteQuery.is("story_id", null)
      : deleteQuery.eq("story_id", storyId);
  const { error: delErr } = await deleteQuery;
  if (delErr) {
    throw new Error(`Generated puzzles, but failed to clear old tasks: ${delErr.message}`);
  }

  const { error: insErr } = await supabase
    .from("tasks")
    .insert(puzzles.map((p, idx) => toRow(p, idx + 1)));
  if (insErr) {
    throw new Error(`Generated puzzles, but failed to save drafts: ${insErr.message}`);
  }
}

/**
 * Executes an async AI puzzle generation job end-to-end and updates
 * `public.ai_generation_jobs` at each stage so hosts see live progress.
 */
export async function executePuzzleGenerationJob(
  payload: PuzzleWorkerPayload,
  options?: { backgroundBudget?: boolean },
): Promise<{ model: string; puzzles: HydratedDraftPuzzle[] }> {
  const supabase = getSupabaseServiceClient();
  const isBackground = Boolean(options?.backgroundBudget);

  const updateJob = async (patch: Record<string, unknown>) => {
    if (!supabase) return;
    await supabase
      .from("ai_generation_jobs")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", payload.jobId);
  };

  try {
    await updateJob({
      status: "running",
      stage: `Loading ${payload.photoUrls.length} room photo${payload.photoUrls.length === 1 ? "" : "s"}...`,
    });

    const activePhotoUrls = isBackground
      ? payload.photoUrls.slice(0, 6)
      : payload.photoUrls.slice(0, 4);

    const resolvedImages = await Promise.all(
      activePhotoUrls.map((url) =>
        fetchStoredPhotoAsInline(url, isBackground ? 15_000 : 4_500),
      ),
    );

    if (resolvedImages.length === 0) {
      throw new Error("No stored photos found for this room.");
    }

    await updateJob({
      stage:
        payload.mode === "replace_one"
          ? `Crafting a fresh clue for ${payload.roomName}...`
          : `Analyzing ${resolvedImages.length} photos & designing tactile puzzles...`,
    });

    const isSingle = payload.mode === "replace_one" || payload.mode === "append";
    const { puzzles: rawPuzzles, model } = await generateRoomPuzzlesFromPhotos({
      roomName: payload.roomName,
      roomSubtitle: payload.roomSubtitle,
      hostNotes: payload.hostNotes,
      storyId: payload.storyId,
      difficulty: payload.difficulty,
      count: isSingle ? 1 : 4,
      steerNote: payload.steerNote,
      existingTitles: payload.existingTitles,
      images: resolvedImages,
      totalBudgetMs: isBackground ? 240_000 : 22_000,
      attemptTimeoutMs: isBackground ? 60_000 : undefined,
      onModelAttempt: async (activeModel, idx) => {
        await updateJob({
          stage:
            idx === 0
              ? `Analyzing ${resolvedImages.length} photos with ${activeModel}...`
              : `Switching to fallback ${activeModel}...`,
          model: activeModel,
        });
      },
    });

    const hydrated = rawPuzzles.map((p) =>
      hydrateDraftPuzzle(p, activePhotoUrls),
    );

    await updateJob({
      stage: `Saving ${hydrated.length} drafted clue${hydrated.length === 1 ? "" : "s"}...`,
      model,
    });

    await saveHydratedPuzzlesToRoom({
      roomId: payload.roomId,
      storyId: payload.storyId ?? null,
      mode: payload.mode,
      replaceTaskId: payload.replaceTaskId,
      puzzles: hydrated,
    });

    await updateJob({
      status: "completed",
      stage: `Done! Drafted ${hydrated.length} clue${hydrated.length === 1 ? "" : "s"} with ${model}.`,
      model,
      puzzle_count: hydrated.length,
      error_message: null,
      completed_at: new Date().toISOString(),
    });

    return { model, puzzles: hydrated };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate puzzles.";
    await updateJob({
      status: "failed",
      stage: "Generation failed",
      error_message: message,
      completed_at: new Date().toISOString(),
    });
    throw err;
  }
}
