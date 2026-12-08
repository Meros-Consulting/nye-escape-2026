import { NextResponse } from "next/server";
import { z } from "zod";
import { canHostAccessGame, getAuthenticatedHost } from "@/lib/host-auth";
import { generateRoomPuzzlesFromPhotos, getGeminiModel } from "@/lib/gemini";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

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
    autoSave: z.boolean().optional(),
    images: z.array(InlineImageSchema).max(6).optional(),
    photoUrls: z.array(z.string().url()).max(6).optional(),
  })
  .refine(
    (d) =>
      (d.images && d.images.length > 0) ||
      (d.photoUrls && d.photoUrls.length > 0),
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
  const res = await fetch(url);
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
    if (supabase && parsedBody.roomId) {
      const { data: roomRow } = await supabase
        .from("rooms")
        .select("id, game_id")
        .eq("id", parsedBody.roomId)
        .maybeSingle();
      if (!roomRow) {
        return NextResponse.json({ error: "Room not found" }, { status: 404 });
      }
      const { data: parentGame } = await supabase
        .from("games")
        .select("owner_id")
        .eq("id", roomRow.game_id)
        .maybeSingle();
      if (!canHostAccessGame(auth.host, parentGame?.owner_id)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const resolvedImages = parsedBody.images?.length
      ? parsedBody.images
      : await Promise.all(
          (parsedBody.photoUrls ?? []).map(fetchStoredPhotoAsInline),
        );

    const puzzles = await generateRoomPuzzlesFromPhotos({
      roomName: parsedBody.roomName,
      roomSubtitle: parsedBody.roomSubtitle,
      hostNotes: parsedBody.hostNotes,
      images: resolvedImages,
    });

    let savedToDb = false;
    if (supabase && parsedBody.roomId && parsedBody.autoSave !== false) {
      const { error: delErr } = await supabase
        .from("tasks")
        .delete()
        .eq("room_id", parsedBody.roomId);
      if (delErr) {
        throw new Error(`Generated puzzles, but failed to clear old tasks: ${delErr.message}`);
      }

      const { error: insErr } = await supabase.from("tasks").insert(
        puzzles.map((p, idx) => ({
          room_id: parsedBody.roomId,
          sort_order: idx + 1,
          status: "draft",
          title: p.title,
          prompt: p.prompt,
          input_type: p.inputType === "digits" ? "digits" : "text",
          placeholder: p.placeholder || "",
          format_hint: p.formatHint || "",
          accepted_answers: p.acceptedAnswers ?? [],
          answer_parts: p.answerParts ?? [],
          hints: p.hints ?? [],
          physical_dependencies: p.needsCountVerification
            ? ["⚠ Verify exact count in room", ...(p.physicalDependencies ?? [])]
            : p.physicalDependencies ?? [],
        })),
      );
      if (insErr) {
        throw new Error(`Generated puzzles, but failed to save drafts: ${insErr.message}`);
      }
      savedToDb = true;
    }

    return NextResponse.json({
      model: getGeminiModel(),
      puzzles,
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
