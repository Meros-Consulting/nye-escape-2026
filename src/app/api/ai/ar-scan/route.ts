import { NextResponse } from "next/server";
import { z } from "zod";
import { SEED_ROOMS } from "@/data/seed-nye";
import { analyzeArObjectScan } from "@/lib/gemini";
import { getStoryArc } from "@/lib/story-engine";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const ArScanRequestSchema = z.object({
  teamId: z.string().min(1),
  storyId: z.string().optional(),
  roomName: z.string().min(1).max(80).default("Current Room"),
  taskId: z.string().min(1),
  mimeType: z.enum(["image/jpeg", "image/webp", "image/png"]).default("image/jpeg"),
  base64Data: z.string().min(32).max(1_600_000),
});

const SCAN_COOLDOWN_MS = 5_000; // 1 scan every 5s per team prevents camera spam
const scanRateLimit = new Map<string, number>();

export async function POST(request: Request) {
  let body: z.infer<typeof ArScanRequestSchema>;
  try {
    body = ArScanRequestSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Invalid camera scan payload." },
      { status: 400 },
    );
  }

  const now = Date.now();
  const lastAt = scanRateLimit.get(body.teamId) ?? 0;
  if (now - lastAt < SCAN_COOLDOWN_MS) {
    const waitSec = Math.ceil((SCAN_COOLDOWN_MS - (now - lastAt)) / 1000);
    return NextResponse.json(
      { error: `Scanner recharging — hold steady for ${waitSec}s.` },
      { status: 429 },
    );
  }

  let taskTitle = "";
  let taskPrompt = "";
  let acceptedAnswers: string[] = [];
  let answerParts: string[][] = [];
  let physicalDependencies: string[] = [];

  const supabase = getSupabaseServiceClient();
  if (supabase) {
    const { data: task } = await supabase
      .from("tasks")
      .select(
        "title, prompt, accepted_answers, answer_parts, physical_dependencies",
      )
      .eq("id", body.taskId)
      .single();

    if (task) {
      taskTitle = task.title;
      taskPrompt = task.prompt;
      acceptedAnswers = (task.accepted_answers as string[]) ?? [];
      answerParts = (task.answer_parts as string[][]) ?? [];
      physicalDependencies = (task.physical_dependencies as string[]) ?? [];
    }
  }

  // Fallback to seed rooms (Solo/Demo mode or seed task IDs)
  if (!taskTitle) {
    const seedTask = SEED_ROOMS.flatMap((r) => r.tasks).find(
      (t) => t.id === body.taskId,
    );
    if (seedTask) {
      taskTitle = seedTask.title;
      taskPrompt = seedTask.prompt;
      acceptedAnswers = seedTask.acceptedAnswers;
      answerParts = seedTask.answerParts;
      physicalDependencies = seedTask.physicalDependencies;
    }
  }

  if (!taskTitle) {
    return NextResponse.json({ error: "Active clue not found." }, { status: 404 });
  }

  scanRateLimit.set(body.teamId, now);
  const story = getStoryArc(body.storyId);

  const result = await analyzeArObjectScan({
    storyTitle: story.title,
    commsLabel: story.commsLabel,
    roomName: body.roomName,
    taskTitle,
    taskPrompt,
    physicalDependencies,
    acceptedAnswers,
    answerParts,
    mimeType: body.mimeType,
    base64Data: body.base64Data,
  });

  return NextResponse.json(result);
}
