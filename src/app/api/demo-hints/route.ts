import { NextResponse } from "next/server";
import { z } from "zod";
import { isDemoAnswerHintsEnabled, pickDemoAnswerHint } from "@/lib/demo-hints";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import type { TaskInputType } from "@/types/game";

const DemoHintsRequestSchema = z.object({
  teamId: z.string().min(1),
  deviceId: z.string().min(1),
});

export async function POST(request: Request) {
  if (!isDemoAnswerHintsEnabled()) {
    return NextResponse.json({ taskHints: {} });
  }

  let body: z.infer<typeof DemoHintsRequestSchema>;
  try {
    body = DemoHintsRequestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ taskHints: {} });
  }

  const { data: membership } = await supabase
    .from("team_members")
    .select("id")
    .eq("team_id", body.teamId)
    .eq("device_id", body.deviceId)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ error: "Not a team member" }, { status: 403 });
  }

  const { data: team } = await supabase
    .from("teams")
    .select("game_id, current_room_slug, story_id")
    .eq("id", body.teamId)
    .maybeSingle();

  if (!team?.current_room_slug) {
    return NextResponse.json({ taskHints: {} });
  }

  const [{ data: room }, { data: game }] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, entry_code")
      .eq("game_id", team.game_id)
      .eq("slug", team.current_room_slug)
      .maybeSingle(),
    supabase
      .from("games")
      .select("default_story_id")
      .eq("id", team.game_id)
      .maybeSingle(),
  ]);

  if (!room) {
    return NextResponse.json({ taskHints: {} });
  }

  const { data: allTasks } = await supabase
    .from("tasks")
    .select("id, story_id, input_type, accepted_answers")
    .eq("room_id", room.id)
    .eq("status", "published");

  const teamStoryId = (team.story_id || game?.default_story_id || null) as string | null;
  const defaultStoryId = (game?.default_story_id || null) as string | null;
  const rows = allTasks ?? [];
  const tasks =
    (teamStoryId && rows.some((r) => r.story_id === teamStoryId)
      ? rows.filter((r) => r.story_id === teamStoryId)
      : rows.some((r) => r.story_id === null)
        ? rows.filter((r) => r.story_id === null)
        : defaultStoryId && rows.some((r) => r.story_id === defaultStoryId)
          ? rows.filter((r) => r.story_id === defaultStoryId)
          : rows);

  const taskHints: Record<string, string> = {};
  for (const t of tasks) {
    const hint = pickDemoAnswerHint(
      t.accepted_answers as string[] | null,
      t.input_type as TaskInputType,
    );
    if (hint) {
      taskHints[t.id] = hint;
    }
  }

  return NextResponse.json({
    demoEntryCode: room.entry_code || undefined,
    taskHints,
  });
}
