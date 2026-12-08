import { NextResponse } from "next/server";
import { NYE_GAME_CONFIG, SEED_ROOMS } from "@/data/seed-nye";
import { DEFAULT_STORY_ID, isValidStoryArcId } from "@/data/stories";
import { getGeminiModel } from "@/lib/gemini";
import { canHostAccessGame, getAuthenticatedHost } from "@/lib/host-auth";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await getAuthenticatedHost();
  if (auth.status === "unauthenticated") {
    return NextResponse.json({ error: "Host sign-in required" }, { status: 401 });
  }
  if (auth.status === "not_invited") {
    return NextResponse.json({ error: "Host invite required" }, { status: 403 });
  }

  const supabase = getSupabaseServiceClient();
  const health = {
    supabaseConfigured: Boolean(supabase),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    geminiModel: getGeminiModel(),
  };

  if (!supabase) {
    return NextResponse.json({
      mode: "solo-demo",
      host: auth.host,
      health,
      game: {
        id: "solo-demo-game",
        slug: NYE_GAME_CONFIG.slug,
        joinCode: "DEMO26",
        title: NYE_GAME_CONFIG.title,
        status: "live",
        defaultStoryId: DEFAULT_STORY_ID,
        broadcast: null,
        endAt: null,
        archivedAt: null,
      },
      rooms: SEED_ROOMS,
      teams: [],
      helpRequests: [],
    });
  }

  const url = new URL(request.url);
  const gameId = url.searchParams.get("gameId");
  const gameSlug =
    url.searchParams.get("gameSlug") ||
    process.env.NEXT_PUBLIC_GAME_SLUG ||
    NYE_GAME_CONFIG.slug;

  const gameQuery = gameId
    ? supabase.from("games").select("*").eq("id", gameId).maybeSingle()
    : supabase.from("games").select("*").eq("slug", gameSlug).maybeSingle();

  const { data: game } = await gameQuery;

  if (!game) {
    return NextResponse.json(
      { error: "Escape not found." },
      { status: 404 },
    );
  }

  if (!canHostAccessGame(auth.host, game.owner_id)) {
    return NextResponse.json(
      { error: "You do not have permission to manage this escape." },
      { status: 403 },
    );
  }

  const [{ data: rooms }, { data: teams }] = await Promise.all([
    supabase
      .from("rooms")
      .select("*")
      .eq("game_id", game.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("teams")
      .select("*")
      .eq("game_id", game.id)
      .order("created_at", { ascending: true }),
  ]);

  const roomIds = (rooms ?? []).map((r) => r.id as string);
  const teamIds = (teams ?? []).map((t) => t.id as string);

  const [{ data: tasks }, { data: help }] = await Promise.all([
    roomIds.length > 0
      ? supabase
          .from("tasks")
          .select("*")
          .in("room_id", roomIds)
          .order("sort_order", { ascending: true })
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    teamIds.length > 0
      ? supabase
          .from("help_requests")
          .select("*")
          .in("team_id", teamIds)
          .is("resolved_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
  ]);

  const formattedRooms = (rooms ?? []).map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    subtitle: r.subtitle,
    sortOrder: r.sort_order,
    entryCode: r.entry_code,
    qrToken: r.qr_token,
    rewardMessage: r.reward_message || "",
    photoUrls: Array.isArray(r.photo_urls)
      ? (r.photo_urls as unknown[]).filter((u): u is string => typeof u === "string")
      : [],
    tasks: (tasks ?? [])
      .filter((t) => t.room_id === r.id)
      .map((t) => ({
        id: t.id,
        roomSlug: r.slug,
        sortOrder: t.sort_order,
        status: t.status,
        title: t.title,
        prompt: t.prompt,
        inputType: t.input_type,
        placeholder: t.placeholder || "",
        formatHint: t.format_hint || "",
        acceptedAnswers: t.accepted_answers || [],
        answerParts: t.answer_parts || [],
        hints: t.hints || [],
        physicalDependencies: t.physical_dependencies || [],
      })),
  }));

  return NextResponse.json({
    mode: "supabase",
    host: auth.host,
    health,
    game: {
      id: game.id,
      slug: game.slug,
      joinCode: game.join_code || "",
      title: game.title,
      status: game.status,
      defaultStoryId: isValidStoryArcId(game.default_story_id)
        ? game.default_story_id
        : DEFAULT_STORY_ID,
      broadcast: game.broadcast,
      endAt: game.end_at,
      archivedAt: game.archived_at ?? null,
    },
    rooms: formattedRooms,
    teams: teams ?? [],
    helpRequests: help ?? [],
  });
}
