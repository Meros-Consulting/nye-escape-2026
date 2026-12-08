import { NextResponse } from "next/server";
import { NYE_GAME_CONFIG } from "@/data/seed-nye";
import { DEFAULT_STORY_ID, isValidStoryArcId } from "@/data/stories";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = (url.searchParams.get("code") || "").trim().toUpperCase();
  const slug = (url.searchParams.get("slug") || "").trim().toLowerCase();

  if (!code && !slug) {
    return NextResponse.json(
      { error: "Provide a game code or slug." },
      { status: 400 },
    );
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    // Solo/Demo mode fallback
    if (
      code === "DEMO26" ||
      slug === NYE_GAME_CONFIG.slug ||
      slug === "demo"
    ) {
      return NextResponse.json({
        game: {
          id: "solo-demo-game",
          slug: NYE_GAME_CONFIG.slug,
          joinCode: "DEMO26",
          title: NYE_GAME_CONFIG.title,
          status: "live",
          defaultStoryId: DEFAULT_STORY_ID,
        },
      });
    }
    return NextResponse.json(
      { error: "Game not found. In Solo/Demo mode, try code DEMO26." },
      { status: 404 },
    );
  }

  const query = code
    ? supabase
        .from("games")
        .select("id, slug, join_code, title, status, default_story_id, archived_at")
        .eq("join_code", code)
        .maybeSingle()
    : supabase
        .from("games")
        .select("id, slug, join_code, title, status, default_story_id, archived_at")
        .eq("slug", slug)
        .maybeSingle();

  const { data: game, error } = await query;
  if (error || !game) {
    return NextResponse.json(
      { error: "Escape not found. Double-check the code with your host." },
      { status: 404 },
    );
  }

  if (game.archived_at) {
    return NextResponse.json(
      { error: "This escape has ended and been archived." },
      { status: 410 },
    );
  }

  return NextResponse.json({
    game: {
      id: game.id,
      slug: game.slug,
      joinCode: game.join_code,
      title: game.title,
      status: game.status,
      defaultStoryId: isValidStoryArcId(game.default_story_id)
        ? game.default_story_id
        : DEFAULT_STORY_ID,
    },
  });
}
