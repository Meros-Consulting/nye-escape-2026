import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidStoryArcId } from "@/data/stories";
import {
  executePuzzleGenerationJob,
  fetchStoredPhotoAsInline,
  hydrateDraftPuzzle,
  signWorkerRequest,
  type PuzzleWorkerPayload,
} from "@/lib/ai-puzzle-worker";
import { generateRoomPuzzlesFromPhotos } from "@/lib/gemini";
import { canHostAccessGame, getAuthenticatedHost } from "@/lib/host-auth";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import type { StoryArcId, TaskDifficulty } from "@/types/game";

export const maxDuration = 26;
const MAX_SYNC_VISION_PHOTOS = 4;

const InlineImageSchema = z.object({
  mimeType: z.string().regex(/^image\/(jpeg|png|webp)$/),
  base64Data: z.string().min(50),
});

const RequestSchema = z
  .object({
    roomId: z.string().min(1).optional(),
    roomName: z.string().min(1),
    roomSubtitle: z.string().nullable().optional(),
    hostNotes: z.string().max(600).optional(),
    storyId: z.string().optional(),
    difficulty: z.enum(["family", "party", "enthusiast"]).optional(),
    mode: z
      .enum(["replace_all", "replace_one", "append"])
      .optional()
      .default("replace_all"),
    replaceTaskId: z.string().min(1).optional(),
    steerNote: z.string().max(300).optional(),
    existingTitles: z.array(z.string().max(120)).max(12).optional(),
    autoSave: z.boolean().optional(),
    images: z.array(InlineImageSchema).max(6).optional(),
    photoUrls: z.array(z.string().url()).max(6).optional(),
  })
  .refine(
    (d) =>
      (d.images && d.images.length > 0) ||
      (d.photoUrls && d.photoUrls.length > 0) ||
      Boolean(d.roomId),
    { message: "Please attach or store 1–6 JPEG/PNG/WebP photos." },
  );

function resolveNetlifyWorkerOrigin(requestUrl: string): string | null {
  const isNetlifyRuntime =
    process.env.NETLIFY === "true" ||
    Boolean(process.env.DEPLOY_PRIME_URL) ||
    Boolean(process.env.URL);
  if (!isNetlifyRuntime) return null;

  try {
    return new URL(requestUrl).origin;
  } catch {
    return process.env.DEPLOY_PRIME_URL || process.env.URL || null;
  }
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedHost();
  if (auth.status === "unauthenticated") {
    return NextResponse.json({ error: "Host sign-in required" }, { status: 401 });
  }
  if (auth.status === "not_invited") {
    return NextResponse.json({ error: "Host invite required" }, { status: 403 });
  }

  let parsedBody: z.infer<typeof RequestSchema>;
  try {
    const json = await request.json();
    parsedBody = RequestSchema.parse(json);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Please attach 1–6 JPEG/PNG/WebP photos.",
      },
      { status: 400 },
    );
  }

  try {
    const supabase = getSupabaseServiceClient();
    let resolvedPhotoUrls = parsedBody.photoUrls ?? [];
    let resolvedStoryId: StoryArcId | undefined =
      parsedBody.storyId && isValidStoryArcId(parsedBody.storyId)
        ? parsedBody.storyId
        : undefined;
    let resolvedDifficulty: TaskDifficulty = parsedBody.difficulty ?? "party";
    let parentGameId: string | null = null;

    if (supabase && parsedBody.roomId) {
      const { data: roomRow } = await supabase
        .from("rooms")
        .select("id, game_id, photo_urls")
        .eq("id", parsedBody.roomId)
        .maybeSingle();
      if (!roomRow) {
        return NextResponse.json({ error: "Room not found" }, { status: 404 });
      }
      parentGameId = roomRow.game_id as string;

      const { data: parentGame } = await supabase
        .from("games")
        .select("owner_id, default_story_id, difficulty")
        .eq("id", roomRow.game_id)
        .maybeSingle();
      if (!canHostAccessGame(auth.host, parentGame?.owner_id)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      if (resolvedPhotoUrls.length === 0 && Array.isArray(roomRow.photo_urls)) {
        resolvedPhotoUrls = (roomRow.photo_urls as unknown[]).filter(
          (u): u is string => typeof u === "string",
        );
      }
      if (!resolvedStoryId && isValidStoryArcId(parentGame?.default_story_id)) {
        resolvedStoryId = parentGame.default_story_id;
      }
      if (
        !parsedBody.difficulty &&
        (parentGame?.difficulty === "family" ||
          parentGame?.difficulty === "party" ||
          parentGame?.difficulty === "enthusiast")
      ) {
        resolvedDifficulty = parentGame.difficulty;
      }
    }

    // Async Netlify Background Function path (Supabase mode with stored room photos)
    if (
      supabase &&
      parsedBody.roomId &&
      parentGameId &&
      parsedBody.autoSave !== false &&
      resolvedPhotoUrls.length > 0 &&
      !parsedBody.images?.length
    ) {
      const { data: jobRow, error: jobErr } = await supabase
        .from("ai_generation_jobs")
        .insert({
          game_id: parentGameId,
          room_id: parsedBody.roomId,
          mode: parsedBody.mode,
          replace_task_id: parsedBody.replaceTaskId ?? null,
          status: "queued",
          stage: "Queued for AI analysis...",
        })
        .select("id")
        .single();

      if (jobErr || !jobRow) {
        throw new Error(
          `Could not create generation job: ${jobErr?.message || "Unknown error"}`,
        );
      }

      const workerPayload: PuzzleWorkerPayload = {
        jobId: jobRow.id as string,
        roomId: parsedBody.roomId,
        roomName: parsedBody.roomName,
        roomSubtitle: parsedBody.roomSubtitle,
        hostNotes: parsedBody.hostNotes,
        storyId: resolvedStoryId,
        difficulty: resolvedDifficulty,
        mode: parsedBody.mode,
        replaceTaskId: parsedBody.replaceTaskId,
        steerNote: parsedBody.steerNote,
        existingTitles: parsedBody.existingTitles,
        photoUrls: resolvedPhotoUrls,
      };

      const workerOrigin = resolveNetlifyWorkerOrigin(request.url);
      if (workerOrigin) {
        const ts = Date.now();
        const sig = signWorkerRequest(workerPayload.jobId, ts);
        try {
          const workerRes = await fetch(
            `${workerOrigin}/.netlify/functions/generate-puzzles-worker`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-worker-ts": String(ts),
                "x-worker-signature": sig,
              },
              body: JSON.stringify(workerPayload),
              signal: AbortSignal.timeout(8_000),
            },
          );

          if (workerRes.status === 202 || workerRes.ok) {
            return NextResponse.json(
              {
                queued: true,
                jobId: workerPayload.jobId,
                status: "queued",
                stage: "Queued for AI analysis...",
              },
              { status: 202 },
            );
          }
          console.warn(
            "[generate-puzzles] Background worker trigger returned",
            workerRes.status,
            "— falling back to inline execution.",
          );
        } catch (dispatchErr) {
          console.warn(
            "[generate-puzzles] Background worker dispatch failed, falling back inline:",
            dispatchErr,
          );
        }
      }

      // Local dev or fallback inline execution (still updates ai_generation_jobs)
      const { model, puzzles } = await executePuzzleGenerationJob(
        workerPayload,
        { backgroundBudget: false },
      );

      return NextResponse.json({
        model,
        puzzles,
        savedToDb: true,
        jobId: workerPayload.jobId,
      });
    }

    // Synchronous path for Solo/Demo mode (inline base64 images)
    const activePhotoUrls = resolvedPhotoUrls.slice(0, MAX_SYNC_VISION_PHOTOS);
    const resolvedImages = parsedBody.images?.length
      ? parsedBody.images.slice(0, MAX_SYNC_VISION_PHOTOS)
      : await Promise.all(
          activePhotoUrls.map((u) => fetchStoredPhotoAsInline(u, 4_500)),
        );

    if (resolvedImages.length === 0) {
      return NextResponse.json(
        { error: "Please upload at least 1 room photo before generating clues." },
        { status: 400 },
      );
    }

    const isSingleMode =
      parsedBody.mode === "replace_one" || parsedBody.mode === "append";

    const { puzzles: rawPuzzles, model } = await generateRoomPuzzlesFromPhotos({
      roomName: parsedBody.roomName,
      roomSubtitle: parsedBody.roomSubtitle,
      hostNotes: parsedBody.hostNotes,
      storyId: resolvedStoryId,
      difficulty: resolvedDifficulty,
      count: isSingleMode ? 1 : 4,
      steerNote: parsedBody.steerNote,
      existingTitles: parsedBody.existingTitles,
      images: resolvedImages,
    });

    const hydrated = rawPuzzles.map((p) =>
      hydrateDraftPuzzle(p, activePhotoUrls),
    );

    return NextResponse.json({
      model,
      puzzles: hydrated,
      savedToDb: false,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate puzzles from photos.",
      },
      { status: 500 },
    );
  }
}
