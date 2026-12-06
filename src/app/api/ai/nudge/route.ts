import { NextResponse } from "next/server";
import { z } from "zod";
import { SEED_ROOMS } from "@/data/seed-nye";
import { generateSafeSmartNudge } from "@/lib/gemini";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const NudgeRequestSchema = z.object({
  teamId: z.string().min(1),
  taskId: z.string().min(1),
  recentGuesses: z.array(z.string().max(80)).max(5).default([]),
});

const NUDGE_COOLDOWN_MS = 2 * 60 * 1000; // 1 nudge per task per 2 minutes
const nudgeRateLimit = new Map<string, number>();

export async function POST(request: Request) {
  let body: z.infer<typeof NudgeRequestSchema>;
  try {
    body = NudgeRequestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const key = `${body.teamId}:${body.taskId}`;
  const now = Date.now();
  const lastAt = nudgeRateLimit.get(key) ?? 0;
  if (now - lastAt < NUDGE_COOLDOWN_MS) {
    const waitSec = Math.ceil((NUDGE_COOLDOWN_MS - (now - lastAt)) / 1000);
    return NextResponse.json(
      { error: `You already got a nudge recently — try again in ${waitSec}s.` },
      { status: 429 },
    );
  }

  let taskTitle = "";
  let taskPrompt = "";
  let acceptedAnswers: string[] = [];
  let answerParts: string[][] = [];
  let fallbackHint =
    "Take a calm look around the room — check every word, colour, and detail mentioned in the clue.";

  const supabase = getSupabaseServiceClient();
  if (supabase) {
    const { data: task } = await supabase
      .from("tasks")
      .select("title, prompt, accepted_answers, answer_parts, hints")
      .eq("id", body.taskId)
      .single();

    if (task) {
      taskTitle = task.title;
      taskPrompt = task.prompt;
      acceptedAnswers = (task.accepted_answers as string[]) ?? [];
      answerParts = (task.answer_parts as string[][]) ?? [];
      const hints = (task.hints as { text: string }[]) ?? [];
      if (hints[0]?.text) fallbackHint = hints[0].text;
    }
  } else {
    // Solo/Demo mode lookup from pre-seeded rooms
    const seedTask = SEED_ROOMS.flatMap((r) => r.tasks).find(
      (t) => t.id === body.taskId,
    );
    if (seedTask) {
      taskTitle = seedTask.title;
      taskPrompt = seedTask.prompt;
      acceptedAnswers = seedTask.acceptedAnswers;
      answerParts = seedTask.answerParts;
      if (seedTask.hints[0]?.text) fallbackHint = seedTask.hints[0].text;
    }
  }

  if (!taskTitle) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  nudgeRateLimit.set(key, now);

  const nudge = await generateSafeSmartNudge({
    taskTitle,
    taskPrompt,
    acceptedAnswers,
    answerParts,
    recentGuesses: body.recentGuesses,
    fallbackHint,
  });

  return NextResponse.json({ nudge });
}
