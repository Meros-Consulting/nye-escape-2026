import { NextResponse } from "next/server";
import { NYE_GAME_CONFIG, SEED_ROOMS } from "@/data/seed-nye";
import { DEFAULT_STORY_ID, isValidStoryArcId } from "@/data/stories";
import { isAdminRequestAuthenticated } from "@/lib/admin-auth";
import { getGeminiModel } from "@/lib/gemini";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const authed = await isAdminRequestAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Admin session required" }, { status: 401 });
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
      health,
      game: {
        slug: NYE_GAME_CONFIG.slug,
        title: NYE_GAME_CONFIG.title,
        status: "live",
        defaultStoryId: DEFAULT_STORY_ID,
        broadcast: null,
        endAt: null,
      },
      rooms: SEED_ROOMS,
      teams: [],
      helpRequests: [],
    });
  }

  const gameSlug = process.env.NEXT_PUBLIC_GAME_SLUG || NYE_GAME_CONFIG.slug;
  const { data: game } = await supabase
    .from("games")
    .select("*")
    .eq("slug", gameSlug)
    .single();

  if (!game) {
    return NextResponse.json(
      { error: `Game "${gameSlug}" not found. Run supabase/seed.sql first.` },
      { status: 404 },
    );
  }

  const [{ data: rooms }, { data: tasks }, { data: teams }, { data: help }] =
    await Promise.all([
      supabase
        .from("rooms")
        .select("*")
        .eq("game_id", game.id)
        .order("sort_order", { ascending: true }),
      supabase.from("tasks").select("*").order("sort_order", { ascending: true }),
      supabase
        .from("teams")
        .select("*")
        .eq("game_id", game.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("help_requests")
        .select("*")
        .is("resolved_at", null)
        .order("created_at", { ascending: false }),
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
    health,
    game: {
      id: game.id,
      slug: game.slug,
      title: game.title,
      status: game.status,
      defaultStoryId: isValidStoryArcId(game.default_story_id)
        ? game.default_story_id
        : DEFAULT_STORY_ID,
      broadcast: game.broadcast,
      endAt: game.end_at,
    },
    rooms: formattedRooms,
    teams: teams ?? [],
    helpRequests: help ?? [],
  });
}
