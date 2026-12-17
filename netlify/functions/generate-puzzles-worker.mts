import {
  executePuzzleGenerationJob,
  verifyWorkerSignature,
  type PuzzleWorkerPayload,
} from "../../src/lib/ai-puzzle-worker";

/**
 * Netlify Background Function (up to 15-minute execution limit).
 * Invoked via signed internal POST from /api/ai/generate-puzzles.
 * Clients receive 202 immediately; progress & completion are written to
 * public.ai_generation_jobs and public.tasks in Supabase.
 */
export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  let payload: PuzzleWorkerPayload;
  try {
    payload = (await req.json()) as PuzzleWorkerPayload;
  } catch {
    return new Response("Invalid JSON payload", { status: 400 });
  }

  const ts = req.headers.get("x-worker-ts");
  const sig = req.headers.get("x-worker-signature");

  if (!verifyWorkerSignature(payload.jobId, ts, sig)) {
    return new Response("Unauthorized worker invocation", { status: 401 });
  }

  try {
    await executePuzzleGenerationJob(payload, { backgroundBudget: true });
    return new Response("OK", { status: 200 });
  } catch (err) {
    console.error("[generate-puzzles-worker] Job failed:", payload.jobId, err);
    return new Response("Worker job failed", { status: 500 });
  }
}

export const config = {
  background: true,
};
