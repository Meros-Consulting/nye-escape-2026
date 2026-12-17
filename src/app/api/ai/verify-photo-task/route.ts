import { NextResponse } from "next/server";
import { z } from "zod";
import { SEED_ROOMS } from "@/data/seed-nye";
import { verifyPhotoMatchTask } from "@/lib/gemini";
import { getStoryArc } from "@/lib/story-engine";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import type { SubmitAnswerResult, TaskConfig } from "@/types/game";

const VerifyPhotoRequestSchema = z.object({
  teamId: z.string().min(1),
  deviceId: z.string().min(1),
  taskId: z.string().min(1),
  storyId: z.string().optional(),
  roomName: z.string().min(1).max(80).default("Current Room"),
  mimeType: z.enum(["image/jpeg", "image/webp", "image/png"]).default("image/jpeg"),
  base64Data: z.string().min(32).max(1_600_000),
});

const VERIFY_COOLDOWN_MS = 4_000;
const verifyRateLimit = new Map<string, number>();

function isAllowedStorageUrl(url: string): boolean {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return false;
  try {
    const target = new URL(url);
    const allowed = new URL(base);
    return (
      target.origin === allowed.origin &&
      target.pathname.startsWith("/storage/v1/object/public/room-photos/")
    );
  } catch {
    return false;
  }
}

async function fetchReferenceImage(
  url?: string,
): Promise<{ mimeType: string; base64Data: string } | null> {
  if (!url || !isAllowedStorageUrl(url)) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "image/jpeg";
    const mimeType = /^image\/(jpeg|png|webp)/.test(contentType)
      ? contentType.split(";")[0]
      : "image/jpeg";
    const arr = await res.arrayBuffer();
    return {
      mimeType,
      base64Data: Buffer.from(arr).toString("base64"),
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  let body: z.infer<typeof VerifyPhotoRequestSchema>;
  try {
    body = VerifyPhotoRequestSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Invalid photo verification payload." },
      { status: 400 },
    );
  }

  const now = Date.now();
  const lastAt = verifyRateLimit.get(body.teamId) ?? 0;
  if (now - lastAt < VERIFY_COOLDOWN_MS) {
    const waitSec = Math.ceil((VERIFY_COOLDOWN_MS - (now - lastAt)) / 1000);
    return NextResponse.json(
      { error: `Optic recharging — try again in ${waitSec}s.` },
      { status: 429 },
    );
  }

  let taskTitle = "";
  let taskPrompt = "";
  let acceptedAnswers: string[] = [];
  let answerParts: string[][] = [];
  let physicalDependencies: string[] = [];
  let taskConfig: TaskConfig | null = null;
  let fromSupabase = false;

  const supabase = getSupabaseServiceClient();
  if (supabase) {
    const { data: task } = await supabase
      .from("tasks")
      .select(
        "title, prompt, accepted_answers, answer_parts, physical_dependencies, task_config",
      )
      .eq("id", body.taskId)
      .maybeSingle();

    if (task) {
      fromSupabase = true;
      taskTitle = task.title;
      taskPrompt = task.prompt;
      acceptedAnswers = (task.accepted_answers as string[]) ?? [];
      answerParts = (task.answer_parts as string[][]) ?? [];
      physicalDependencies = (task.physical_dependencies as string[]) ?? [];
      taskConfig = (task.task_config as TaskConfig | null) ?? null;
    }
  }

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
      taskConfig = seedTask.taskConfig ?? null;
    }
  }

  if (!taskTitle) {
    return NextResponse.json({ error: "Active clue not found." }, { status: 404 });
  }

  verifyRateLimit.set(body.teamId, now);
  const story = getStoryArc(body.storyId);
  const referenceImage = await fetchReferenceImage(taskConfig?.referencePhotoUrl);

  const vision = await verifyPhotoMatchTask({
    storyTitle: story.title,
    commsLabel: story.commsLabel,
    roomName: body.roomName,
    taskTitle,
    taskPrompt,
    targetDescription:
      taskConfig?.photoTargetDescription ||
      taskConfig?.photoTargetPrompt ||
      physicalDependencies.join(" | "),
    physicalDependencies,
    acceptedAnswers,
    answerParts,
    playerImage: {
      mimeType: body.mimeType,
      base64Data: body.base64Data,
    },
    referenceImage,
  });

  let solveResult: SubmitAnswerResult | null = null;
  if (vision.matched && supabase && fromSupabase) {
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      "complete_verified_task",
      {
        p_team_id: body.teamId,
        p_device_id: body.deviceId,
        p_task_id: body.taskId,
      },
    );
    if (rpcErr) {
      return NextResponse.json(
        {
          ...vision,
          error: `Matched target, but could not record solve: ${rpcErr.message}`,
        },
        { status: 500 },
      );
    }
    solveResult = rpcData as SubmitAnswerResult;
  }

  return NextResponse.json({
    ...vision,
    solveResult,
  });
}
