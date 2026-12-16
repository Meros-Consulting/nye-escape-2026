import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const ReportSchema = z.object({
  category: z.enum(["ai_nudge", "ai_puzzle", "ugc_team"]),
  reason: z.string().trim().min(3).max(400),
  targetId: z.string().trim().max(120).optional(),
  gameId: z.string().trim().max(120).optional(),
  contentSnippet: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  let parsed: z.infer<typeof ReportSchema>;
  try {
    parsed = ReportSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Please provide a valid report category and reason." },
      { status: 400 },
    );
  }

  const reportId = randomUUID();

  // Structured server log for compliance review & operational triage
  console.warn("[moderation-report]", {
    reportId,
    category: parsed.category,
    targetId: parsed.targetId ?? null,
    gameId: parsed.gameId ?? null,
    reason: parsed.reason,
    contentSnippet: parsed.contentSnippet ?? null,
    reportedAt: new Date().toISOString(),
  });

  // If associated with a Supabase game, also surface a lightweight event to the host feed
  if (parsed.gameId) {
    const supabase = getSupabaseServiceClient();
    if (supabase) {
      await supabase.from("activity_events").insert({
        game_id: parsed.gameId,
        type: "content_report",
        message: `Content flagged (${parsed.category}): ${parsed.reason.slice(0, 120)}`,
      });
    }
  }

  return NextResponse.json({ ok: true, reportId });
}
