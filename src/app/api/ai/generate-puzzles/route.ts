import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidStoryArcId } from "@/data/stories";
import { canHostAccessGame, getAuthenticatedHost } from "@/lib/host-auth";
import { generateRoomPuzzlesFromPhotos, type DraftPuzzle } from "@/lib/gemini";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import type {
  StoryArcId,
  TaskConfig,
  TaskDifficulty,
  TaskMediaClue,
} from "@/types/game";

export const maxDuration = 26;
const MAX_VISION_PHOTOS = 4;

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
    mode: z.enum(["replace_all", "replace_one", "append"]).optional().default("replace_all"),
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

function isAllowedStorageUrl(url: string): boolean {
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

async function fetchStoredPhotoAsInline(
  url: string,
): Promise<{ mimeType: string; base64Data: string }> {
  if (!isAllowedStorageUrl(url)) {
    throw new Error("Photo URL must come from the room-photos storage bucket.");
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(4_500) });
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

function hydrateDraftPuzzle(
  p: DraftPuzzle,
  photoUrls: string[],
): {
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
} {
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

    if (supabase && parsedBody.roomId) {
      const { data: roomRow } = await supabase
        .from("rooms")
        .select("id, game_id, photo_urls")
        .eq("id", parsedBody.roomId)
        .maybeSingle();
      if (!roomRow) {
        return NextResponse.json({ error: "Room not found" }, { status: 404 });
      }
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

    // Cap to 4 photos sent to Gemini Vision to stay well under Netlify's 30s limit
    const activePhotoUrls = resolvedPhotoUrls.slice(0, MAX_VISION_PHOTOS);
    const resolvedImages = parsedBody.images?.length
      ? parsedBody.images.slice(0, MAX_VISION_PHOTOS)
      : await Promise.all(activePhotoUrls.map(fetchStoredPhotoAsInline));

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

    let savedToDb = false;
    if (supabase && parsedBody.roomId && parsedBody.autoSave !== false) {
      if (parsedBody.mode === "replace_one" && parsedBody.replaceTaskId && hydrated[0]) {
        const p = hydrated[0];
        const { error: updErr } = await supabase
          .from("tasks")
          .update({
            status: "draft",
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
          })
          .eq("id", parsedBody.replaceTaskId)
          .eq("room_id", parsedBody.roomId);

        if (updErr) {
          throw new Error(`Generated clue, but failed to update task: ${updErr.message}`);
        }
        savedToDb = true;
      } else if (parsedBody.mode === "append" && hydrated[0]) {
        const { data: existing } = await supabase
          .from("tasks")
          .select("sort_order")
          .eq("room_id", parsedBody.roomId);
        const nextOrder =
          Math.max(0, ...(existing ?? []).map((r) => Number(r.sort_order) || 0)) + 1;
        const p = hydrated[0];
        const { error: insErr } = await supabase.from("tasks").insert({
          room_id: parsedBody.roomId,
          sort_order: nextOrder,
          status: "draft",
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
        if (insErr) {
          throw new Error(`Generated clue, but failed to append task: ${insErr.message}`);
        }
        savedToDb = true;
      } else {
        const { error: delErr } = await supabase
          .from("tasks")
          .delete()
          .eq("room_id", parsedBody.roomId);
        if (delErr) {
          throw new Error(
            `Generated puzzles, but failed to clear old tasks: ${delErr.message}`,
          );
        }

        const { error: insErr } = await supabase.from("tasks").insert(
          hydrated.map((p, idx) => ({
            room_id: parsedBody.roomId,
            sort_order: idx + 1,
            status: "draft",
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
          })),
        );
        if (insErr) {
          throw new Error(
            `Generated puzzles, but failed to save drafts: ${insErr.message}`,
          );
        }
        savedToDb = true;
      }
    }

    return NextResponse.json({
      model,
      puzzles: hydrated,
      savedToDb,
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
