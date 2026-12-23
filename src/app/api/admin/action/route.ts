import { NextResponse } from "next/server";
import { NYE_GAME_CONFIG } from "@/data/seed-nye";
import { isValidStoryArcId } from "@/data/stories";
import {
  generateGameJoinCode,
  generateRoomEntryCode,
  generateRoomQrToken,
  slugifyText,
} from "@/lib/escape-helpers";
import { canHostAccessGame, getAuthenticatedHost } from "@/lib/host-auth";
import { validateUserText } from "@/lib/moderation";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await getAuthenticatedHost();
  if (auth.status === "unauthenticated") {
    return NextResponse.json({ error: "Host sign-in required" }, { status: 401 });
  }
  if (auth.status === "not_invited") {
    return NextResponse.json({ error: "Host invite required" }, { status: 403 });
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

  const gameId = typeof body.gameId === "string" && body.gameId.trim() ? body.gameId.trim() : null;
  const gameSlug =
    (typeof body.gameSlug === "string" && body.gameSlug.trim()) ||
    process.env.NEXT_PUBLIC_GAME_SLUG ||
    NYE_GAME_CONFIG.slug;

  const { data: game } = gameId
    ? await supabase.from("games").select("*").eq("id", gameId).maybeSingle()
    : await supabase.from("games").select("*").eq("slug", gameSlug).maybeSingle();

  if (!game) {
    return NextResponse.json({ error: "Escape not found" }, { status: 404 });
  }

  if (!canHostAccessGame(auth.host, game.owner_id)) {
    return NextResponse.json(
      { error: "You do not have permission to modify this escape." },
      { status: 403 },
    );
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

    case "update_game_title": {
      const title = String(body.title || "").trim();
      if (title.length < 2) {
        return NextResponse.json({ error: "Title too short" }, { status: 400 });
      }
      const check = validateUserText(title, "Escape title");
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      await supabase.from("games").update({ title }).eq("id", game.id);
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
        .eq("id", teamId)
        .eq("game_id", game.id);
      return NextResponse.json({ ok: true });
    }

    case "rename_team": {
      const teamId = String(body.teamId || "").trim();
      const name = String(body.name || "").trim();
      if (!teamId || name.length < 2 || name.length > 40) {
        return NextResponse.json(
          { error: "Team name must be between 2 and 40 characters." },
          { status: 400 },
        );
      }
      const check = validateUserText(name, "Team name");
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      await supabase
        .from("teams")
        .update({ name })
        .eq("id", teamId)
        .eq("game_id", game.id);
      return NextResponse.json({ ok: true });
    }

    case "remove_team": {
      const teamId = String(body.teamId || "").trim();
      if (!teamId) {
        return NextResponse.json({ error: "Missing teamId" }, { status: 400 });
      }
      await supabase
        .from("teams")
        .delete()
        .eq("id", teamId)
        .eq("game_id", game.id);
      return NextResponse.json({ ok: true });
    }

    case "resolve_help": {
      const helpId = String(body.helpId || "");
      const { data: helpRow } = await supabase
        .from("help_requests")
        .select("id, team_id")
        .eq("id", helpId)
        .maybeSingle();
      if (!helpRow) {
        return NextResponse.json({ error: "Help request not found" }, { status: 404 });
      }
      const { data: teamRow } = await supabase
        .from("teams")
        .select("id")
        .eq("id", helpRow.team_id)
        .eq("game_id", game.id)
        .maybeSingle();
      if (!teamRow) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      await supabase
        .from("help_requests")
        .update({ resolved_at: new Date().toISOString() })
        .eq("id", helpId);
      return NextResponse.json({ ok: true });
    }

    case "set_difficulty": {
      const difficulty = String(body.difficulty || "");
      if (
        difficulty !== "family" &&
        difficulty !== "party" &&
        difficulty !== "enthusiast"
      ) {
        return NextResponse.json({ error: "Invalid difficulty" }, { status: 400 });
      }
      await supabase
        .from("games")
        .update({ difficulty })
        .eq("id", game.id);
      return NextResponse.json({ ok: true, difficulty });
    }

    case "save_room_tasks": {
      const roomId = String(body.roomId || "");
      const tasks = (body.tasks as Array<Record<string, unknown>>) || [];
      if (!roomId) {
        return NextResponse.json({ error: "roomId required" }, { status: 400 });
      }
      const { data: room } = await supabase
        .from("rooms")
        .select("id")
        .eq("id", roomId)
        .eq("game_id", game.id)
        .maybeSingle();
      if (!room) {
        return NextResponse.json({ error: "Room not found in this escape" }, { status: 404 });
      }

      const VALID_TASK_TYPES = new Set([
        "text",
        "digits",
        "dial_lock",
        "color_sequence",
        "choice",
        "sequence",
        "photo_match",
      ]);
      const UUID_RE =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      const hasScopedStory = body.storyId !== undefined;
      const scopedStoryId =
        typeof body.storyId === "string" && isValidStoryArcId(body.storyId)
          ? body.storyId
          : null;

      // Preserve existing UUIDs so live edits never orphan team_task_progress
      let existingQuery = supabase
        .from("tasks")
        .select("id")
        .eq("room_id", roomId);
      if (hasScopedStory) {
        existingQuery =
          scopedStoryId === null
            ? existingQuery.is("story_id", null)
            : existingQuery.eq("story_id", scopedStoryId);
      }
      const { data: existingRows } = await existingQuery;
      const existingIds = new Set(
        (existingRows ?? []).map((r) => String(r.id)),
      );
      const incomingPersistedIds = new Set(
        tasks
          .map((t) => (typeof t.id === "string" ? t.id : ""))
          .filter((id) => UUID_RE.test(id) && existingIds.has(id)),
      );

      const idsToDelete = [...existingIds].filter(
        (id) => !incomingPersistedIds.has(id),
      );
      if (idsToDelete.length > 0) {
        const { error: delErr } = await supabase
          .from("tasks")
          .delete()
          .in("id", idsToDelete)
          .eq("room_id", roomId);
        if (delErr) {
          return NextResponse.json(
            { error: `Could not remove deleted tasks: ${delErr.message}` },
            { status: 500 },
          );
        }
      }

      const toUpdate: Array<Record<string, unknown>> = [];
      const toInsert: Array<Record<string, unknown>> = [];

      tasks.forEach((t, idx) => {
        const rawTaskType = typeof t.taskType === "string" ? t.taskType : "";
        const resolvedTaskType = VALID_TASK_TYPES.has(rawTaskType)
          ? rawTaskType
          : t.inputType === "digits"
            ? "digits"
            : "text";
        const taskStoryId = hasScopedStory
          ? scopedStoryId
          : typeof t.storyId === "string" && isValidStoryArcId(t.storyId)
            ? t.storyId
            : null;
        const row = {
          room_id: roomId,
          story_id: taskStoryId,
          sort_order: idx + 1,
          status: t.status === "published" ? "published" : "draft",
          title: String(t.title || `Task ${idx + 1}`),
          prompt: String(t.prompt || ""),
          input_type:
            resolvedTaskType === "digits" || resolvedTaskType === "dial_lock"
              ? "digits"
              : "text",
          task_type: resolvedTaskType,
          task_config: t.taskConfig ?? null,
          media_clue: t.mediaClue ?? null,
          placeholder: String(t.placeholder || ""),
          format_hint: String(t.formatHint || ""),
          accepted_answers: t.acceptedAnswers ?? [],
          answer_parts: t.answerParts ?? [],
          hints: t.hints ?? [],
          physical_dependencies: t.physicalDependencies ?? [],
        };

        const id = typeof t.id === "string" ? t.id : "";
        if (UUID_RE.test(id) && existingIds.has(id)) {
          toUpdate.push({ id, ...row });
        } else {
          toInsert.push(row);
        }
      });

      if (toUpdate.length > 0) {
        const { error: updErr } = await supabase
          .from("tasks")
          .upsert(toUpdate, { onConflict: "id" });
        if (updErr) {
          return NextResponse.json(
            { error: `Could not update tasks: ${updErr.message}` },
            { status: 500 },
          );
        }
      }
      if (toInsert.length > 0) {
        const { error: insErr } = await supabase.from("tasks").insert(toInsert);
        if (insErr) {
          return NextResponse.json(
            { error: `Could not save new tasks: ${insErr.message}` },
            { status: 500 },
          );
        }
      }
      return NextResponse.json({ ok: true });
    }

    case "add_room": {
      const name = String(body.name || "").trim();
      const subtitle = String(body.subtitle || "").trim() || null;
      const rewardMessage =
        String(body.rewardMessage || "").trim() ||
        `${name || "Room"} cleared! Proceed to your next room.`;
      if (!name) {
        return NextResponse.json({ error: "Room name required" }, { status: 400 });
      }
      const { data: existingRooms } = await supabase
        .from("rooms")
        .select("slug, sort_order")
        .eq("game_id", game.id);

      const usedSlugs = new Set((existingRooms ?? []).map((r) => r.slug));
      const nextOrder =
        Math.max(0, ...(existingRooms ?? []).map((r) => Number(r.sort_order) || 0)) + 1;
      let slug = slugifyText(name, `room-${nextOrder}`);
      if (usedSlugs.has(slug)) {
        slug = `${slug}-${nextOrder}`;
      }

      const { data: created, error: insErr } = await supabase
        .from("rooms")
        .insert({
          game_id: game.id,
          slug,
          name,
          subtitle,
          sort_order: nextOrder,
          entry_code: generateRoomEntryCode(),
          qr_token: generateRoomQrToken(),
          reward_message: rewardMessage,
        })
        .select("*")
        .single();

      if (insErr || !created) {
        return NextResponse.json(
          { error: `Could not add room: ${insErr?.message || "Unknown error"}` },
          { status: 500 },
        );
      }
      return NextResponse.json({ ok: true, room: created });
    }

    case "update_room": {
      const roomId = String(body.roomId || "");
      if (!roomId) {
        return NextResponse.json({ error: "roomId required" }, { status: 400 });
      }
      const updates: Record<string, unknown> = {};
      if (typeof body.name === "string" && body.name.trim()) {
        updates.name = body.name.trim();
      }
      if (typeof body.subtitle === "string") {
        updates.subtitle = body.subtitle.trim() || null;
      }
      if (typeof body.rewardMessage === "string") {
        updates.reward_message = body.rewardMessage.trim();
      }
      if (body.regenerateCodes === true) {
        updates.entry_code = generateRoomEntryCode();
        updates.qr_token = generateRoomQrToken();
      }
      const { error: updErr } = await supabase
        .from("rooms")
        .update(updates)
        .eq("id", roomId)
        .eq("game_id", game.id);
      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    case "delete_room": {
      const roomId = String(body.roomId || "");
      if (!roomId) {
        return NextResponse.json({ error: "roomId required" }, { status: 400 });
      }
      const { error: delErr } = await supabase
        .from("rooms")
        .delete()
        .eq("id", roomId)
        .eq("game_id", game.id);
      if (delErr) {
        return NextResponse.json({ error: delErr.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    case "reset_game": {
      await supabase.from("teams").delete().eq("game_id", game.id);
      await supabase.from("activity_events").delete().eq("game_id", game.id);
      await supabase
        .from("games")
        .update({ broadcast: null, broadcast_at: null, status: "lobby" })
        .eq("id", game.id);
      return NextResponse.json({ ok: true });
    }

    case "archive_game": {
      const archived = Boolean(body.archived);
      await supabase
        .from("games")
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq("id", game.id);
      return NextResponse.json({ ok: true });
    }

    case "clone_game": {
      const newTitle =
        (typeof body.title === "string" && body.title.trim()) ||
        `${game.title} (Copy)`;
      const baseSlug = slugifyText(newTitle, "escape");
      const newSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

      const { data: clonedGame, error: cloneErr } = await supabase
        .from("games")
        .insert({
          owner_id: auth.host.userId,
          slug: newSlug,
          join_code: generateGameJoinCode(),
          title: newTitle,
          status: "setup",
          default_story_id: game.default_story_id,
          timezone: game.timezone,
        })
        .select("id, slug, join_code, title")
        .single();

      if (cloneErr || !clonedGame) {
        return NextResponse.json(
          { error: cloneErr?.message || "Could not clone escape" },
          { status: 500 },
        );
      }

      const { data: sourceRooms } = await supabase
        .from("rooms")
        .select("*")
        .eq("game_id", game.id)
        .order("sort_order", { ascending: true });

      for (const r of sourceRooms ?? []) {
        const { data: newRoom } = await supabase
          .from("rooms")
          .insert({
            game_id: clonedGame.id,
            slug: r.slug,
            name: r.name,
            subtitle: r.subtitle,
            sort_order: r.sort_order,
            entry_code: generateRoomEntryCode(),
            qr_token: generateRoomQrToken(),
            reward_message: r.reward_message,
            photo_urls: r.photo_urls ?? [],
          })
          .select("id")
          .single();

        if (!newRoom) continue;

        const { data: sourceTasks } = await supabase
          .from("tasks")
          .select("*")
          .eq("room_id", r.id)
          .order("sort_order", { ascending: true });

        if (sourceTasks && sourceTasks.length > 0) {
          await supabase.from("tasks").insert(
            sourceTasks.map((t) => ({
              room_id: newRoom.id,
              story_id: t.story_id ?? null,
              sort_order: t.sort_order,
              status: t.status,
              title: t.title,
              prompt: t.prompt,
              input_type: t.input_type,
              task_type: t.task_type ?? t.input_type ?? "text",
              task_config: t.task_config ?? null,
              media_clue: t.media_clue ?? null,
              placeholder: t.placeholder,
              format_hint: t.format_hint,
              accepted_answers: t.accepted_answers,
              answer_parts: t.answer_parts,
              hints: t.hints,
              physical_dependencies: t.physical_dependencies,
            })),
          );
        }
      }

      return NextResponse.json({ ok: true, game: clonedGame });
    }

    case "update_build_step": {
      const step = Number(body.buildStep);
      if (!Number.isInteger(step) || step < 1 || step > 5) {
        return NextResponse.json({ error: "Invalid buildStep" }, { status: 400 });
      }
      await supabase
        .from("games")
        .update({ build_step: step })
        .eq("id", game.id);
      return NextResponse.json({ ok: true, buildStep: step });
    }

    case "save_checkpoints": {
      const routingMode = body.routingMode === "linear" ? "linear" : "staggered";
      const checkpointConfig =
        body.checkpointConfig && typeof body.checkpointConfig === "object"
          ? body.checkpointConfig
          : {};
      const nextStep = Math.max(Number(game.build_step) || 4, 5);
      const { error: updErr } = await supabase
        .from("games")
        .update({
          routing_mode: routingMode,
          checkpoint_config: checkpointConfig,
          build_step: nextStep,
        })
        .eq("id", game.id);
      if (updErr) {
        return NextResponse.json(
          { error: `Could not save checkpoints: ${updErr.message}` },
          { status: 500 },
        );
      }
      return NextResponse.json({ ok: true, routingMode, buildStep: nextStep });
    }

    case "approve_and_publish_all": {
      const { data: gameRooms } = await supabase
        .from("rooms")
        .select("id")
        .eq("game_id", game.id);
      const roomIds = (gameRooms ?? []).map((r) => r.id as string);
      if (roomIds.length > 0) {
        const { error: pubErr } = await supabase
          .from("tasks")
          .update({ status: "published" })
          .in("room_id", roomIds);
        if (pubErr) {
          return NextResponse.json(
            { error: `Could not publish tasks: ${pubErr.message}` },
            { status: 500 },
          );
        }
      }
      const now = new Date().toISOString();
      await supabase
        .from("games")
        .update({ approved_at: now, build_step: 5 })
        .eq("id", game.id);
      return NextResponse.json({ ok: true, approvedAt: now });
    }

    case "unlock_game": {
      const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
      let allowed = auth.host.role === "super_admin" || !stripeConfigured;
      let unlockSource = auth.host.role === "super_admin" ? "promo" : "demo";

      if (!allowed && auth.host.userId) {
        const { data: ent } = await supabase
          .from("host_entitlements")
          .select("id, expires_at")
          .eq("user_id", auth.host.userId)
          .eq("status", "active")
          .eq("product_id", "host_pro")
          .limit(1)
          .maybeSingle();
        if (ent && (!ent.expires_at || Date.parse(ent.expires_at) > Date.now())) {
          allowed = true;
          unlockSource = "pro";
        }
      }

      if (!allowed) {
        return NextResponse.json(
          { error: "Payment required to unlock this escape." },
          { status: 402 },
        );
      }

      const now = new Date().toISOString();
      const { error: unlockErr } = await supabase
        .from("games")
        .update({
          approved_at: game.approved_at || now,
          unlocked_at: now,
          unlock_source: unlockSource,
          status: game.status === "setup" ? "lobby" : game.status,
          build_step: 5,
        })
        .eq("id", game.id);
      if (unlockErr) {
        return NextResponse.json(
          { error: `Could not unlock escape: ${unlockErr.message}` },
          { status: 500 },
        );
      }
      return NextResponse.json({ ok: true, unlockedAt: now, unlockSource });
    }

    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
}
