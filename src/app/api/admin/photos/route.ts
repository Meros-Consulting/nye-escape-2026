import { NextResponse } from "next/server";
import { z } from "zod";
import { canHostAccessGame, getAuthenticatedHost } from "@/lib/host-auth";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const BUCKET = "room-photos";
const MAX_PHOTOS_PER_ROOM = 6;

const UploadSchema = z.object({
  roomId: z.string().min(1),
  roomSlug: z.string().min(1),
  images: z
    .array(
      z.object({
        name: z.string().max(120).optional(),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        base64Data: z.string().min(50),
      }),
    )
    .min(1)
    .max(MAX_PHOTOS_PER_ROOM),
});

const DeleteSchema = z.object({
  roomId: z.string().min(1),
  photoUrl: z.string().url(),
});

function extForMime(mime: "image/jpeg" | "image/png" | "image/webp"): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

function extractStoragePath(publicUrl: string): string | null {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedHost();
  if (auth.status === "unauthenticated") {
    return NextResponse.json({ error: "Host sign-in required" }, { status: 401 });
  }
  if (auth.status === "not_invited") {
    return NextResponse.json({ error: "Host invite required" }, { status: 403 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase Storage is not configured in Solo/Demo mode." },
      { status: 503 },
    );
  }

  let parsed: z.infer<typeof UploadSchema>;
  try {
    parsed = UploadSchema.parse(await request.json());
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Please provide 1–6 JPEG, PNG, or WebP images.",
      },
      { status: 400 },
    );
  }

  const { data: room, error: roomErr } = await supabase
    .from("rooms")
    .select("id, game_id, slug, photo_urls")
    .eq("id", parsed.roomId)
    .single();

  if (roomErr || !room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const { data: parentGame } = await supabase
    .from("games")
    .select("owner_id")
    .eq("id", room.game_id)
    .maybeSingle();

  if (!canHostAccessGame(auth.host, parentGame?.owner_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const existingUrls = Array.isArray(room.photo_urls)
    ? (room.photo_urls as unknown[]).filter(
        (u): u is string => typeof u === "string",
      )
    : [];

  const remainingSlots = Math.max(0, MAX_PHOTOS_PER_ROOM - existingUrls.length);
  if (remainingSlots === 0) {
    return NextResponse.json(
      { error: `Maximum ${MAX_PHOTOS_PER_ROOM} stored photos per room.` },
      { status: 400 },
    );
  }

  const toUpload = parsed.images.slice(0, remainingSlots);
  const newUrls: string[] = [];

  for (let i = 0; i < toUpload.length; i += 1) {
    const img = toUpload[i];
    const buffer = Buffer.from(img.base64Data, "base64");
    const ext = extForMime(img.mimeType);
    const objectPath = `games/${room.game_id}/${room.id}/${Date.now()}-${i}-${Math.random()
      .toString(36)
      .slice(2, 7)}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from(BUCKET)
      .upload(objectPath, buffer, {
        contentType: img.mimeType,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: `Photo upload failed: ${uploadErr.message}` },
        { status: 500 },
      );
    }

    const { data: publicData } = supabase.storage
      .from(BUCKET)
      .getPublicUrl(objectPath);
    newUrls.push(publicData.publicUrl);
  }

  const updatedUrls = [...existingUrls, ...newUrls].slice(0, MAX_PHOTOS_PER_ROOM);
  const { error: updateErr } = await supabase
    .from("rooms")
    .update({ photo_urls: updatedUrls })
    .eq("id", room.id);

  if (updateErr) {
    return NextResponse.json(
      { error: `Could not save photo URLs: ${updateErr.message}` },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, photoUrls: updatedUrls });
}

export async function DELETE(request: Request) {
  const auth = await getAuthenticatedHost();
  if (auth.status === "unauthenticated") {
    return NextResponse.json({ error: "Host sign-in required" }, { status: 401 });
  }
  if (auth.status === "not_invited") {
    return NextResponse.json({ error: "Host invite required" }, { status: 403 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase Storage is not configured in Solo/Demo mode." },
      { status: 503 },
    );
  }

  let parsed: z.infer<typeof DeleteSchema>;
  try {
    parsed = DeleteSchema.parse(await request.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid delete request." },
      { status: 400 },
    );
  }

  const { data: room, error: roomErr } = await supabase
    .from("rooms")
    .select("id, game_id, photo_urls")
    .eq("id", parsed.roomId)
    .single();

  if (roomErr || !room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const { data: parentGame } = await supabase
    .from("games")
    .select("owner_id")
    .eq("id", room.game_id)
    .maybeSingle();

  if (!canHostAccessGame(auth.host, parentGame?.owner_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const storagePath = extractStoragePath(parsed.photoUrl);
  if (storagePath) {
    await supabase.storage.from(BUCKET).remove([storagePath]);
  }

  const existingUrls = Array.isArray(room.photo_urls)
    ? (room.photo_urls as unknown[]).filter(
        (u): u is string => typeof u === "string",
      )
    : [];
  const updatedUrls = existingUrls.filter((u) => u !== parsed.photoUrl);

  const { error: updateErr } = await supabase
    .from("rooms")
    .update({ photo_urls: updatedUrls })
    .eq("id", room.id);

  if (updateErr) {
    return NextResponse.json(
      { error: `Could not update room photos: ${updateErr.message}` },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, photoUrls: updatedUrls });
}
