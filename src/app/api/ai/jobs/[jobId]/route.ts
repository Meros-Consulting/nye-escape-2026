import { NextResponse } from "next/server";
import { canHostAccessGame, getAuthenticatedHost } from "@/lib/host-auth";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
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
      { error: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const { jobId } = await context.params;
  if (!jobId) {
    return NextResponse.json({ error: "Missing jobId" }, { status: 400 });
  }

  const { data: job, error } = await supabase
    .from("ai_generation_jobs")
    .select(
      "id, game_id, room_id, mode, replace_task_id, status, stage, model, puzzle_count, error_message, created_at, updated_at, completed_at",
    )
    .eq("id", jobId)
    .maybeSingle();

  if (error || !job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  const { data: parentGame } = await supabase
    .from("games")
    .select("owner_id")
    .eq("id", job.game_id)
    .maybeSingle();

  if (!canHostAccessGame(auth.host, parentGame?.owner_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    job: {
      id: job.id,
      gameId: job.game_id,
      roomId: job.room_id,
      mode: job.mode,
      replaceTaskId: job.replace_task_id,
      status: job.status,
      stage: job.stage,
      model: job.model,
      puzzleCount: job.puzzle_count,
      errorMessage: job.error_message,
      createdAt: job.created_at,
      updatedAt: job.updated_at,
      completedAt: job.completed_at,
    },
  });
}
