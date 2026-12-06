-- NYE Escape 2026 — Atomic SECURITY DEFINER RPCs

-- Helper: generate a 4-letter unambiguous uppercase team code (excludes I, O, 0, 1)
create or replace function public.generate_team_code()
returns char(4)
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  i int;
begin
  loop
    candidate := '';
    for i in 1..4 loop
      candidate := candidate || substr(alphabet, floor(random() * length(alphabet) + 1)::int, 1);
    end loop;
    exit when not exists (select 1 from public.teams where code = candidate);
  end loop;
  return candidate;
end;
$$;

-- 1. Create Team (staggered starting room by team creation count)
create or replace function public.create_team(
  p_game_slug text,
  p_team_name text,
  p_nickname text,
  p_device_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games%rowtype;
  v_team_count int;
  v_start_room public.rooms%rowtype;
  v_code char(4);
  v_team_id uuid;
begin
  select * into v_game from public.games where slug = p_game_slug;
  if not found then
    raise exception 'Game not found';
  end if;

  select count(*)::int into v_team_count from public.teams where game_id = v_game.id;

  -- Pick starting room via staggered rotation over rooms ordered by sort_order
  select * into v_start_room
  from public.rooms
  where game_id = v_game.id
  order by sort_order asc
  offset (v_team_count % greatest((select count(*) from public.rooms where game_id = v_game.id), 1))
  limit 1;

  v_code := public.generate_team_code();

  insert into public.teams (game_id, code, name, rotation_index, current_room_slug, current_room_unlocked)
  values (v_game.id, v_code, trim(p_team_name), v_team_count, v_start_room.slug, false)
  returning id into v_team_id;

  insert into public.team_members (team_id, nickname, device_id)
  values (v_team_id, trim(p_nickname), p_device_id);

  insert into public.activity_events (game_id, team_id, type, message)
  values (v_game.id, v_team_id, 'team_joined', trim(p_team_name) || ' entered the game');

  return jsonb_build_object(
    'teamId', v_team_id,
    'teamCode', v_code,
    'teamName', trim(p_team_name),
    'nickname', trim(p_nickname)
  );
end;
$$;

-- 2. Join or Rejoin Team (max 5 players; rejoin restores existing nickname on new device)
create or replace function public.join_team(
  p_team_code text,
  p_nickname text,
  p_device_id text,
  p_rejoin boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team public.teams%rowtype;
  v_member_count int;
  v_existing public.team_members%rowtype;
begin
  select * into v_team from public.teams where code = upper(trim(p_team_code));
  if not found then
    raise exception 'Team code not found';
  end if;

  -- If rejoining by existing nickname, update device_id
  if p_rejoin then
    select * into v_existing
    from public.team_members
    where team_id = v_team.id and lower(nickname) = lower(trim(p_nickname))
    limit 1;

    if found then
      update public.team_members
      set device_id = p_device_id, last_seen_at = now()
      where id = v_existing.id;

      return jsonb_build_object(
        'teamId', v_team.id,
        'teamCode', v_team.code,
        'teamName', v_team.name,
        'nickname', v_existing.nickname
      );
    end if;
  end if;

  select count(*)::int into v_member_count from public.team_members where team_id = v_team.id;
  if v_member_count >= 5 and not exists (
    select 1 from public.team_members where team_id = v_team.id and device_id = p_device_id
  ) then
    raise exception 'This team already has 5 players';
  end if;

  insert into public.team_members (team_id, nickname, device_id)
  values (v_team.id, trim(p_nickname), p_device_id)
  on conflict (team_id, device_id)
  do update set nickname = excluded.nickname, last_seen_at = now();

  return jsonb_build_object(
    'teamId', v_team.id,
    'teamCode', v_team.code,
    'teamName', v_team.name,
    'nickname', trim(p_nickname)
  );
end;
$$;

-- 3. Unlock Room (anti-skip guard + friendly wrong-room redirect)
create or replace function public.unlock_room(
  p_team_id uuid,
  p_device_id text,
  p_code_or_token text,
  p_room_slug text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team public.teams%rowtype;
  v_expected public.rooms%rowtype;
  v_scanned public.rooms%rowtype;
  v_clean text := upper(trim(p_code_or_token));
begin
  if not exists (select 1 from public.team_members where team_id = p_team_id and device_id = p_device_id) then
    raise exception 'Not a member of this team';
  end if;

  select * into v_team from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'Team not found';
  end if;

  select * into v_expected from public.rooms where slug = v_team.current_room_slug;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'All rooms are already cleared!');
  end if;

  -- Check if code/token matches expected room
  if (p_room_slug is null or p_room_slug = v_expected.slug)
     and (upper(v_expected.entry_code) = v_clean or upper(v_expected.qr_token) = v_clean) then
    if not v_team.current_room_unlocked then
      update public.teams
      set current_room_unlocked = true, room_started_at = now()
      where id = v_team.id;

      insert into public.activity_events (game_id, team_id, type, message)
      values (v_team.game_id, v_team.id, 'room_unlocked', v_team.name || ' entered ' || v_expected.name);
    end if;

    return jsonb_build_object('ok', true, 'roomSlug', v_expected.slug, 'roomName', v_expected.name);
  end if;

  -- Check if they scanned a DIFFERENT room's poster
  select * into v_scanned
  from public.rooms
  where game_id = v_team.game_id
    and (upper(entry_code) = v_clean or upper(qr_token) = v_clean or slug = p_room_slug)
  limit 1;

  if found and v_scanned.slug <> v_expected.slug then
    return jsonb_build_object(
      'ok', false,
      'wrongRoom', true,
      'message', 'You''re at ' || v_scanned.name || ', but your team''s next stop is ' || v_expected.name || '.'
    );
  end if;

  return jsonb_build_object('ok', false, 'message', 'That room code doesn''t match. Double-check the doorway poster.');
end;
$$;

-- 4. Submit Answer (atomic row-locked check, partial-part feedback, cooldown, dynamic routing)
create or replace function public.submit_answer(
  p_team_id uuid,
  p_device_id text,
  p_task_id uuid,
  p_guess text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team public.teams%rowtype;
  v_member public.team_members%rowtype;
  v_task public.tasks%rowtype;
  v_room public.rooms%rowtype;
  v_prog public.team_task_progress%rowtype;
  v_norm text;
  v_is_correct boolean := false;
  v_ans text;
  v_parts_total int := 0;
  v_parts_correct int := 0;
  v_part jsonb;
  v_opt text;
  v_recent jsonb;
  v_wrong_count int;
  v_cooldown timestamptz := null;
  v_unsolved_in_room int;
  v_next_room public.rooms%rowtype;
  v_room_escaped boolean := false;
  v_game_finished boolean := false;
  v_new_visited text[];
begin
  select * into v_member
  from public.team_members
  where team_id = p_team_id and device_id = p_device_id;
  if not found then
    raise exception 'Not a member of this team';
  end if;

  select * into v_team from public.teams where id = p_team_id for update;
  if v_team.cooldown_until is not null and v_team.cooldown_until > now() then
    return jsonb_build_object(
      'correct', false,
      'cooldownUntil', v_team.cooldown_until,
      'message', 'Take a breath — try again in a few seconds.'
    );
  end if;

  select * into v_task from public.tasks where id = p_task_id and status = 'published';
  if not found then
    raise exception 'Task not found';
  end if;
  select * into v_room from public.rooms where id = v_task.room_id;

  insert into public.team_task_progress (team_id, task_id)
  values (v_team.id, v_task.id)
  on conflict (team_id, task_id) do nothing;

  select * into v_prog
  from public.team_task_progress
  where team_id = v_team.id and task_id = v_task.id
  for update;

  -- Idempotent if another teammate just solved it
  if v_prog.solved then
    return jsonb_build_object('correct', true, 'alreadySolved', true, 'roomEscaped', false);
  end if;

  v_norm := public.normalize_answer(coalesce(p_guess, ''));

  for v_ans in select jsonb_array_elements_text(v_task.accepted_answers) loop
    if public.normalize_answer(v_ans) = v_norm and length(v_norm) > 0 then
      v_is_correct := true;
      exit;
    end if;
  end loop;

  if v_is_correct then
    update public.team_task_progress
    set solved = true, solved_by = v_member.nickname, solved_at = now(), attempts = attempts + 1
    where team_id = v_team.id and task_id = v_task.id;

    insert into public.activity_events (game_id, team_id, type, message)
    values (v_team.game_id, v_team.id, 'task_solved', v_team.name || ' solved ' || v_task.title);

    -- Check if all published tasks in this room are now solved
    select count(*)::int into v_unsolved_in_room
    from public.tasks t
    left join public.team_task_progress p on p.task_id = t.id and p.team_id = v_team.id
    where t.room_id = v_room.id and t.status = 'published' and coalesce(p.solved, false) = false;

    if v_unsolved_in_room = 0 then
      v_room_escaped := true;
      v_new_visited := array_append(v_team.visited_rooms, v_room.slug);

      -- Pick least-occupied unvisited room dynamically
      select r.* into v_next_room
      from public.rooms r
      where r.game_id = v_team.game_id
        and not (r.slug = any(v_new_visited))
      order by (
        select count(*) from public.teams ot
        where ot.game_id = v_team.game_id
          and ot.id <> v_team.id
          and ot.current_room_slug = r.slug
          and ot.current_room_unlocked = true
          and ot.finished_at is null
      ) asc, r.sort_order asc
      limit 1;

      if found then
        update public.teams
        set visited_rooms = v_new_visited,
            current_room_slug = v_next_room.slug,
            current_room_unlocked = false,
            room_started_at = null
        where id = v_team.id;
      else
        v_game_finished := true;
        update public.teams
        set visited_rooms = v_new_visited,
            current_room_slug = null,
            current_room_unlocked = false,
            finished_at = now()
        where id = v_team.id;
      end if;

      insert into public.activity_events (game_id, team_id, type, message)
      values (v_team.game_id, v_team.id, 'room_escaped', v_team.name || ' escaped ' || v_room.name);
    end if;

    return jsonb_build_object(
      'correct', true,
      'alreadySolved', false,
      'roomEscaped', v_room_escaped,
      'gameFinished', v_game_finished,
      'nextRoomSlug', v_next_room.slug,
      'nextRoomName', v_next_room.name
    );
  end if;

  -- Wrong guess: deterministic partial-part count (never leaks which part)
  v_parts_total := jsonb_array_length(v_task.answer_parts);
  if v_parts_total > 0 then
    for v_part in select jsonb_array_elements(v_task.answer_parts) loop
      for v_opt in select jsonb_array_elements_text(v_part) loop
        if position(public.normalize_answer(v_opt) in v_norm) > 0 then
          v_parts_correct := v_parts_correct + 1;
          exit;
        end if;
      end loop;
    end loop;
  end if;

  -- Track recent wrong timestamps (rolling 60s window) for 5-wrong -> 20s cooldown
  select coalesce(jsonb_agg(elem), '[]'::jsonb) into v_recent
  from jsonb_array_elements(v_prog.recent_wrong) elem
  where (elem->>'at')::timestamptz > now() - interval '60 seconds';

  v_recent := v_recent || jsonb_build_array(jsonb_build_object('guess', left(p_guess, 64), 'at', now()));
  v_wrong_count := jsonb_array_length(v_recent);

  if v_wrong_count >= 5 then
    v_cooldown := now() + interval '20 seconds';
    update public.teams set cooldown_until = v_cooldown where id = v_team.id;
  end if;

  update public.team_task_progress
  set attempts = attempts + 1, recent_wrong = v_recent
  where team_id = v_team.id and task_id = v_task.id;

  return jsonb_build_object(
    'correct', false,
    'partsCorrect', v_parts_correct,
    'partsTotal', v_parts_total,
    'cooldownUntil', v_cooldown
  );
end;
$$;

-- 5. Reveal Hint (sequential 1 -> 2 -> 3, tiebreak cost only)
create or replace function public.reveal_hint(
  p_team_id uuid,
  p_device_id text,
  p_task_id uuid,
  p_tier int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task public.tasks%rowtype;
  v_prog public.team_task_progress%rowtype;
  v_hint jsonb;
  v_penalty int := 30;
begin
  if not exists (select 1 from public.team_members where team_id = p_team_id and device_id = p_device_id) then
    raise exception 'Not a member of this team';
  end if;

  select * into v_task from public.tasks where id = p_task_id;
  if not found then
    raise exception 'Task not found';
  end if;

  insert into public.team_task_progress (team_id, task_id)
  values (p_team_id, p_task_id)
  on conflict (team_id, task_id) do nothing;

  select * into v_prog
  from public.team_task_progress
  where team_id = p_team_id and task_id = p_task_id
  for update;

  if p_tier <= v_prog.hints_revealed then
    v_hint := v_task.hints -> (p_tier - 1);
    return jsonb_build_object('tier', p_tier, 'text', v_hint->>'text', 'alreadyRevealed', true);
  end if;

  if p_tier <> v_prog.hints_revealed + 1 then
    raise exception 'Unlock hints in order';
  end if;

  v_hint := v_task.hints -> (p_tier - 1);
  v_penalty := coalesce((v_hint->>'penaltySeconds')::int, 30);

  update public.team_task_progress
  set hints_revealed = p_tier
  where team_id = p_team_id and task_id = p_task_id;

  update public.teams
  set penalty_seconds = penalty_seconds + v_penalty
  where id = p_team_id;

  return jsonb_build_object('tier', p_tier, 'text', v_hint->>'text', 'alreadyRevealed', false);
end;
$$;

-- 6. Request Host Help
create or replace function public.request_help(
  p_team_id uuid,
  p_device_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team public.teams%rowtype;
begin
  if not exists (select 1 from public.team_members where team_id = p_team_id and device_id = p_device_id) then
    raise exception 'Not a member of this team';
  end if;

  select * into v_team from public.teams where id = p_team_id;

  insert into public.help_requests (team_id, room_slug)
  values (v_team.id, v_team.current_room_slug);

  insert into public.activity_events (game_id, team_id, type, message)
  values (v_team.game_id, v_team.id, 'help_requested', v_team.name || ' called the host');

  return jsonb_build_object('ok', true);
end;
$$;

-- 7. Get Safe Team State (returns only revealed hints and public task metadata)
create or replace function public.get_team_state(
  p_team_id uuid,
  p_device_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team public.teams%rowtype;
  v_game public.games%rowtype;
  v_room public.rooms%rowtype;
  v_total_rooms int;
  v_members jsonb;
  v_tasks jsonb := '[]'::jsonb;
begin
  if not exists (select 1 from public.team_members where team_id = p_team_id and device_id = p_device_id) then
    raise exception 'Not a member of this team';
  end if;

  select * into v_team from public.teams where id = p_team_id;
  select * into v_game from public.games where id = v_team.game_id;
  select count(*)::int into v_total_rooms from public.rooms where game_id = v_game.id;

  select coalesce(jsonb_agg(m.nickname order by m.id), '[]'::jsonb)
  into v_members
  from public.team_members m
  where m.team_id = v_team.id;

  if v_team.current_room_slug is not null then
    select * into v_room from public.rooms where slug = v_team.current_room_slug;
    if found then
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', t.id,
          'sortOrder', t.sort_order,
          'title', t.title,
          'prompt', t.prompt,
          'inputType', t.input_type,
          'placeholder', coalesce(t.placeholder, ''),
          'formatHint', coalesce(t.format_hint, ''),
          'totalHints', jsonb_array_length(t.hints),
          'solved', coalesce(p.solved, false),
          'solvedBy', p.solved_by,
          'solvedAnswerDisplay', case when coalesce(p.solved, false) then t.accepted_answers->>0 else null end,
          'hintsRevealed', coalesce(p.hints_revealed, 0),
          'revealedHints', (
            select coalesce(jsonb_agg(jsonb_build_object('tier', (h->>'tier')::int, 'text', h->>'text')), '[]'::jsonb)
            from jsonb_array_elements(t.hints) h
            where (h->>'tier')::int <= coalesce(p.hints_revealed, 0)
          ),
          'attempts', coalesce(p.attempts, 0)
        ) order by t.sort_order
      ), '[]'::jsonb)
      into v_tasks
      from public.tasks t
      left join public.team_task_progress p on p.task_id = t.id and p.team_id = v_team.id
      where t.room_id = v_room.id and t.status = 'published';
    end if;
  end if;

  return jsonb_build_object(
    'mode', 'supabase',
    'gameTitle', v_game.title,
    'gameStatus', v_game.status,
    'broadcast', v_game.broadcast,
    'teamId', v_team.id,
    'teamCode', v_team.code,
    'teamName', v_team.name,
    'memberCount', jsonb_array_length(v_members),
    'members', v_members,
    'totalRooms', v_total_rooms,
    'roomsCleared', coalesce(array_length(v_team.visited_rooms, 1), 0),
    'visitedRooms', to_jsonb(v_team.visited_rooms),
    'currentRoom', case when v_room.id is not null then jsonb_build_object(
      'slug', v_room.slug,
      'name', v_room.name,
      'subtitle', v_room.subtitle,
      'sortOrder', v_room.sort_order,
      'rewardMessage', coalesce(v_room.reward_message, '')
    ) else null end,
    'currentRoomUnlocked', v_team.current_room_unlocked,
    'tasks', v_tasks,
    'cooldownUntil', v_team.cooldown_until,
    'finished', v_team.finished_at is not null,
    'startedAt', v_team.started_at,
    'finishedAt', v_team.finished_at,
    'penaltySeconds', v_team.penalty_seconds
  );
end;
$$;
