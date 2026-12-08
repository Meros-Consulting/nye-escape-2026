import { NextResponse } from "next/server";
import { NYE_GAME_CONFIG } from "@/data/seed-nye";
import { isValidStoryArcId } from "@/data/stories";
import { isAdminRequestAuthenticated } from "@/lib/admin-auth";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const authed = await isAdminRequestAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Admin session required" }, { status: 401 });
  }

  const supabase = getSupabaseServiceClient();
  const body = (await request.json()) as Record<string, unknown>;
  const action = String(body.action || "");

  if (!supabase) {
    return NextResponse.json({
      ok: true,
      mode: "solo-demo",
      note: "Updated locally (connect Supabase to persist across devices).",
    });
  }

  const gameSlug = process.env.NEXT_PUBLIC_GAME_SLUG || NYE_GAME_CONFIG.slug;
  const { data: game } = await supabase
    .from("games")
    .select("id, end_at")
    .eq("slug", gameSlug)
    .single();

  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  switch (action) {
    case "broadcast": {
      const text = String(body.message || "").trim() || null;
      await supabase
        .from("games")
        .update({ broadcast: text, broadcast_at: new Date().toISOString() })
        .eq("id", game.id);
      if (text) {
        await supabase.from("activity_events").insert({
          game_id: game.id,
          type: "broadcast",
          message: `Host: ${text}`,
        });
      }
      return NextResponse.json({ ok: true });
    }

    case "game_status": {
      const status = String(body.status || "live");
      await supabase.from("games").update({ status }).eq("id", game.id);
      return NextResponse.json({ ok: true });
    }

    case "set_default_story": {
      const storyId = String(body.storyId || "");
      if (!isValidStoryArcId(storyId)) {
        return NextResponse.json({ error: "Invalid storyId" }, { status: 400 });
      }
      await supabase
        .from("games")
        .update({ default_story_id: storyId })
        .eq("id", game.id);
      return NextResponse.json({ ok: true, defaultStoryId: storyId });
    }

    case "extend_time": {
      const baseMs = game.end_at ? Date.parse(game.end_at) : Date.now() + 90 * 60_000;
      const nextEnd = new Date(baseMs + 10 * 60_000).toISOString();
      await supabase.from("games").update({ end_at: nextEnd }).eq("id", game.id);
      return NextResponse.json({ ok: true, endAt: nextEnd });
    }

    case "force_unlock_room": {
      const teamId = String(body.teamId || "");
      await supabase
        .from("teams")
        .update({
          current_room_unlocked: true,
          room_started_at: new Date().toISOString(),
        })
        .eq("id", teamId);
      return NextResponse.json({ ok: true });
    }

    case "resolve_help": {
      const helpId = String(body.helpId || "");
      await supabase
        .from("help_requests")
        .update({ resolved_at: new Date().toISOString() })
        .eq("id", helpId);
      return NextResponse.json({ ok: true });
    }

    case "save_room_tasks": {
      const roomId = String(body.roomId || "");
      const tasks = (body.tasks as Array<Record<string, unknown>>) || [];
      if (!roomId) {
        return NextResponse.json({ error: "roomId required" }, { status: 400 });
      }
      const { error: delErr } = await supabase
        .from("tasks")
        .delete()
        .eq("room_id", roomId);
      if (delErr) {
        return NextResponse.json(
          { error: `Could not update tasks: ${delErr.message}` },
          { status: 500 },
        );
      }
      if (tasks.length > 0) {
        const { error: insErr } = await supabase.from("tasks").insert(
          tasks.map((t, idx) => ({
            room_id: roomId,
            sort_order: idx + 1,
            status: t.status === "published" ? "published" : "draft",
            title: String(t.title || `Task ${idx + 1}`),
            prompt: String(t.prompt || ""),
            input_type: t.inputType === "digits" ? "digits" : "text",
            placeholder: String(t.placeholder || ""),
            format_hint: String(t.formatHint || ""),
            accepted_answers: t.acceptedAnswers ?? [],
            answer_parts: t.answerParts ?? [],
            hints: t.hints ?? [],
            physical_dependencies: t.physicalDependencies ?? [],
          })),
        );
        if (insErr) {
          return NextResponse.json(
            { error: `Could not save tasks: ${insErr.message}` },
            { status: 500 },
          );
        }
      }
      return NextResponse.json({ ok: true });
    }

    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
}
