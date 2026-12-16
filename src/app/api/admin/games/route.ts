import { NextResponse } from "next/server";
import { z } from "zod";
import { NYE_GAME_CONFIG, SEED_ROOMS } from "@/data/seed-nye";
import { DEFAULT_STORY_ID, isValidStoryArcId } from "@/data/stories";
import {
  generateGameJoinCode,
  generateRoomEntryCode,
  generateRoomQrToken,
  slugifyText,
} from "@/lib/escape-helpers";
import { getAuthenticatedHost } from "@/lib/host-auth";
import { validateUserText } from "@/lib/moderation";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const CreateGameSchema = z.object({
  title: z.string().min(2).max(80),
  slug: z.string().max(60).optional(),
  defaultStoryId: z.string().optional(),
  timezone: z.string().max(64).optional(),
  endAt: z.string().nullable().optional(),
  midnightAt: z.string().nullable().optional(),
  seedStarterTasks: z.boolean().optional(),
  rooms: z
    .array(
      z.object({
        name: z.string().min(1).max(60),
        subtitle: z.string().max(120).nullable().optional(),
        rewardMessage: z.string().max(240).optional(),
      }),
    )
    .min(1)
    .max(12),
});

export async function GET() {
  const auth = await getAuthenticatedHost();
  if (auth.status === "unauthenticated") {
    return NextResponse.json({ error: "Host sign-in required" }, { status: 401 });
  }
  if (auth.status === "not_invited") {
    return NextResponse.json({ error: "Host invite required" }, { status: 403 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({
      mode: "solo-demo",
      host: auth.host,
      games: [
        {
          id: "solo-demo-game",
          slug: NYE_GAME_CONFIG.slug,
          joinCode: "DEMO26",
          title: NYE_GAME_CONFIG.title,
          status: "live",
          defaultStoryId: DEFAULT_STORY_ID,
          roomCount: SEED_ROOMS.length,
          publishedTaskCount: SEED_ROOMS.reduce(
            (sum, r) => sum + r.tasks.filter((t) => t.status === "published").length,
            0,
          ),
          teamCount: 0,
          createdAt: new Date().toISOString(),
          archivedAt: null,
          buildStep: 5,
          approvedAt: new Date().toISOString(),
          unlockedAt: new Date().toISOString(),
        },
      ],
    });
  }

  let query = supabase
    .from("games")
    .select("*")
    .order("created_at", { ascending: false });

  if (auth.host.role !== "super_admin" && auth.host.userId) {
    query = query.eq("owner_id", auth.host.userId);
  }

  const { data: games, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: `Could not load escapes: ${error.message}` },
      { status: 500 },
    );
  }

  const gameIds = (games ?? []).map((g) => g.id as string);
  if (gameIds.length === 0) {
    return NextResponse.json({
      mode: "supabase",
      host: auth.host,
      games: [],
    });
  }

  const [{ data: rooms }, { data: teams }] = await Promise.all([
    supabase.from("rooms").select("id, game_id").in("game_id", gameIds),
    supabase.from("teams").select("id, game_id").in("game_id", gameIds),
  ]);

  const roomIds = (rooms ?? []).map((r) => r.id as string);
  const { data: tasks } = roomIds.length
    ? await supabase
        .from("tasks")
        .select("id, room_id, status")
        .in("room_id", roomIds)
    : { data: [] as Array<{ id: string; room_id: string; status: string }> };

  const roomToGame = new Map<string, string>();
  const roomCountByGame = new Map<string, number>();
  for (const r of rooms ?? []) {
    roomToGame.set(r.id, r.game_id);
    roomCountByGame.set(r.game_id, (roomCountByGame.get(r.game_id) ?? 0) + 1);
  }

  const publishedCountByGame = new Map<string, number>();
  for (const t of tasks ?? []) {
    if (t.status !== "published") continue;
    const gId = roomToGame.get(t.room_id);
    if (!gId) continue;
    publishedCountByGame.set(gId, (publishedCountByGame.get(gId) ?? 0) + 1);
  }

  const teamCountByGame = new Map<string, number>();
  for (const tm of teams ?? []) {
    teamCountByGame.set(tm.game_id, (teamCountByGame.get(tm.game_id) ?? 0) + 1);
  }

  return NextResponse.json({
    mode: "supabase",
    host: auth.host,
    games: (games ?? []).map((g) => ({
      id: g.id,
      slug: g.slug,
      joinCode: g.join_code || "",
      title: g.title,
      status: g.status,
      defaultStoryId: isValidStoryArcId(g.default_story_id)
        ? g.default_story_id
        : DEFAULT_STORY_ID,
      roomCount: roomCountByGame.get(g.id) ?? 0,
      publishedTaskCount: publishedCountByGame.get(g.id) ?? 0,
      teamCount: teamCountByGame.get(g.id) ?? 0,
      createdAt: g.created_at,
      archivedAt: g.archived_at ?? null,
      buildStep:
        typeof g.build_step === "number"
          ? g.build_step
          : g.status === "setup"
            ? 3
            : 5,
      approvedAt: g.approved_at ?? null,
      unlockedAt: g.unlocked_at ?? null,
    })),
  });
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

  let parsed: z.infer<typeof CreateGameSchema>;
  try {
    parsed = CreateGameSchema.parse(await request.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid escape details." },
      { status: 400 },
    );
  }

  const titleCheck = validateUserText(parsed.title, "Escape title");
  if (!titleCheck.ok) {
    return NextResponse.json({ error: titleCheck.error }, { status: 400 });
  }
  for (const room of parsed.rooms) {
    const roomCheck = validateUserText(room.name, "Room name");
    if (!roomCheck.ok) {
      return NextResponse.json({ error: roomCheck.error }, { status: 400 });
    }
  }

  if (!supabase) {
    const demoSlug = slugifyText(parsed.slug?.trim() || parsed.title, "my-escape");
    return NextResponse.json(
      {
        ok: true,
        mode: "solo-demo",
        game: {
          id: "solo-demo-game",
          slug: demoSlug,
          joinCode: "DEMO26",
          title: parsed.title.trim(),
        },
      },
      { status: 201 },
    );
  }

  const baseSlug = slugifyText(parsed.slug?.trim() || parsed.title, "escape");
  let slug = baseSlug;
  const { data: existingSlug } = await supabase
    .from("games")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (existingSlug) {
    slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const defaultStoryId = isValidStoryArcId(parsed.defaultStoryId)
    ? parsed.defaultStoryId
    : DEFAULT_STORY_ID;

  const joinCode = generateGameJoinCode();

  const baseInsert = {
    owner_id: auth.host.userId,
    slug,
    join_code: joinCode,
    title: parsed.title.trim(),
    status: "setup",
    default_story_id: defaultStoryId,
    timezone: parsed.timezone?.trim() || "Europe/London",
    end_at: parsed.endAt || null,
    midnight_at: parsed.midnightAt || null,
  };

  let { data: createdGame, error: gameErr } = await supabase
    .from("games")
    .insert({ ...baseInsert, build_step: 3 })
    .select("id, slug, join_code, title")
    .single();

  if (gameErr && /build_step/i.test(gameErr.message)) {
    const retry = await supabase
      .from("games")
      .insert(baseInsert)
      .select("id, slug, join_code, title")
      .single();
    createdGame = retry.data;
    gameErr = retry.error;
  }

  if (gameErr || !createdGame) {
    return NextResponse.json(
      { error: `Could not create escape: ${gameErr?.message || "Unknown error"}` },
      { status: 500 },
    );
  }

  const usedRoomSlugs = new Set<string>();
  const roomRows = parsed.rooms.map((r, idx) => {
    let rSlug = slugifyText(r.name, `room-${idx + 1}`);
    if (usedRoomSlugs.has(rSlug)) {
      rSlug = `${rSlug}-${idx + 1}`;
    }
    usedRoomSlugs.add(rSlug);
    return {
      game_id: createdGame.id,
      slug: rSlug,
      name: r.name.trim(),
      subtitle: r.subtitle?.trim() || null,
      sort_order: idx + 1,
      entry_code: generateRoomEntryCode(),
      qr_token: generateRoomQrToken(),
      reward_message:
        r.rewardMessage?.trim() ||
        `${r.name.trim()} cleared! Head to your next room.`,
    };
  });

  const { data: insertedRooms, error: roomErr } = await supabase
    .from("rooms")
    .insert(roomRows)
    .select("id, name");

  if (roomErr) {
    await supabase.from("games").delete().eq("id", createdGame.id);
    return NextResponse.json(
      { error: `Could not create rooms: ${roomErr.message}` },
      { status: 500 },
    );
  }

  if (parsed.seedStarterTasks && insertedRooms?.length) {
    const starterTasks = insertedRooms.map((room) => ({
      room_id: room.id,
      sort_order: 1,
      status: "draft",
      title: `${room.name} Starter Clue`,
      prompt: `Replace this draft with a real puzzle hidden in ${room.name}, or upload room photos and click Generate with AI.`,
      input_type: "text",
      placeholder: "Enter answer",
      format_hint: "1 word or number",
      accepted_answers: ["ESCAPE"],
      answer_parts: [],
      hints: [
        { tier: 1, text: "Look closely around the room.", penaltySeconds: 0 },
        { tier: 2, text: "Check near eye level for the clue.", penaltySeconds: 30 },
        { tier: 3, text: "The placeholder answer is ESCAPE.", penaltySeconds: 60 },
      ],
      physical_dependencies: [],
    }));
    await supabase.from("tasks").insert(starterTasks);
  }

  return NextResponse.json(
    {
      ok: true,
      game: {
        id: createdGame.id,
        slug: createdGame.slug,
        joinCode: createdGame.join_code,
        title: createdGame.title,
      },
    },
    { status: 201 },
  );
}
