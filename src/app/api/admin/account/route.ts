import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAuthenticatedHost,
  getSupabaseAuthServerClient,
  normalizeEmail,
} from "@/lib/host-auth";
import {
  extractRoomPhotoStoragePath,
  ROOM_PHOTOS_BUCKET,
} from "@/lib/storage-paths";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const DeleteAccountSchema = z.object({
  confirmEmail: z.string().trim().email(),
});

export async function DELETE(request: Request) {
  const auth = await getAuthenticatedHost();
  if (auth.status === "unauthenticated") {
    return NextResponse.json(
      { error: "Host sign-in required" },
      { status: 401 },
    );
  }
  if (auth.status === "not_invited") {
    return NextResponse.json(
      { error: "Host invite required" },
      { status: 403 },
    );
  }

  if (auth.host.mode === "solo-demo" || !auth.host.userId || !auth.host.email) {
    return NextResponse.json(
      {
        error:
          "Solo/Demo mode runs locally with no cloud Host account to delete.",
      },
      { status: 400 },
    );
  }

  let parsed: z.infer<typeof DeleteAccountSchema>;
  try {
    parsed = DeleteAccountSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Please enter your signed-in email address to confirm." },
      { status: 400 },
    );
  }

  if (normalizeEmail(parsed.confirmEmail) !== normalizeEmail(auth.host.email)) {
    return NextResponse.json(
      { error: "Confirmation email does not match your signed-in account." },
      { status: 400 },
    );
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase service credentials are not configured." },
      { status: 503 },
    );
  }

  // 1. Locate all games owned by this host
  const { data: ownedGames, error: gamesErr } = await supabase
    .from("games")
    .select("id")
    .eq("owner_id", auth.host.userId);

  if (gamesErr) {
    return NextResponse.json(
      { error: `Could not locate hosted games: ${gamesErr.message}` },
      { status: 500 },
    );
  }

  const gameIds = (ownedGames ?? []).map((g) => g.id as string);
  let deletedPhotosCount = 0;

  // 2. Remove any uploaded room photos from Supabase Storage
  if (gameIds.length > 0) {
    const { data: rooms, error: roomsErr } = await supabase
      .from("rooms")
      .select("photo_urls")
      .in("game_id", gameIds);

    if (roomsErr) {
      return NextResponse.json(
        { error: `Could not inspect room photos: ${roomsErr.message}` },
        { status: 500 },
      );
    }

    const storagePaths: string[] = [];
    for (const room of rooms ?? []) {
      const urls = Array.isArray(room.photo_urls)
        ? (room.photo_urls as unknown[])
        : [];
      for (const url of urls) {
        if (typeof url !== "string") continue;
        const path = extractRoomPhotoStoragePath(url);
        if (path) storagePaths.push(path);
      }
    }

    if (storagePaths.length > 0) {
      const { error: removeErr } = await supabase.storage
        .from(ROOM_PHOTOS_BUCKET)
        .remove(storagePaths);
      if (removeErr) {
        return NextResponse.json(
          { error: `Could not delete uploaded room photos: ${removeErr.message}` },
          { status: 500 },
        );
      }
      deletedPhotosCount = storagePaths.length;
    }

    // 3. Delete owned games (cascades rooms, tasks, teams, members, events)
    const { error: deleteGamesErr } = await supabase
      .from("games")
      .delete()
      .in("id", gameIds);

    if (deleteGamesErr) {
      return NextResponse.json(
        { error: `Could not delete hosted games: ${deleteGamesErr.message}` },
        { status: 500 },
      );
    }
  }

  // 4. Remove host invite entry if present (non-fatal if email was env-allowlisted)
  await supabase
    .from("host_invites")
    .delete()
    .eq("email", normalizeEmail(auth.host.email));

  // 5. Delete Supabase Auth user
  const { error: authDelErr } = await supabase.auth.admin.deleteUser(
    auth.host.userId,
  );
  if (authDelErr) {
    return NextResponse.json(
      { error: `Could not delete auth account: ${authDelErr.message}` },
      { status: 500 },
    );
  }

  // 6. Clear current auth session cookies
  const authClient = await getSupabaseAuthServerClient();
  if (authClient) {
    await authClient.auth.signOut();
  }

  return NextResponse.json({
    ok: true,
    deletedGamesCount: gameIds.length,
    deletedPhotosCount,
  });
}
