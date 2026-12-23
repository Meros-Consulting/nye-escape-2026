-- Migration 013: Per-Scenario (Story Arc) Tasks
-- Allows each room to hold scenario-specific questions (story_id) so teams
-- playing different story arcs receive questions tailored to their scenario,
-- with automatic fallback to shared (story_id IS NULL) or default-story tasks.

alter table public.tasks
  add column if not exists story_id text;

do $$
declare
  c_name text;
begin
  for c_name in
    select con.conname
    from pg_constraint con
    join pg_attribute att
      on att.attrelid = con.conrelid
     and att.attnum = any(con.conkey)
    where con.conrelid = 'public.tasks'::regclass
      and con.contype = 'c'
      and att.attname = 'story_id'
  loop
    execute format('alter table public.tasks drop constraint %I', c_name);
  end loop;
end $$;

alter table public.tasks
  add constraint tasks_story_id_check
  check (
    story_id is null
    or story_id in (
      'zombie-outbreak',
      'spy-cipher',
      'time-rift',
      'grand-heist',
      'dino-escape',
      'stillageddon'
    )
  );

create index if not exists idx_tasks_room_story
  on public.tasks(room_id, story_id, sort_order);

-- Update safe public task view to include story_id
create or replace view public.v_task_public as
select
  t.id,
  t.room_id,
  r.slug as room_slug,
  t.sort_order,
  t.title,
  t.prompt,
  t.input_type,
  t.placeholder,
  t.format_hint,
  jsonb_array_length(t.hints) as total_hints,
  t.story_id
from public.tasks t
join public.rooms r on r.id = t.room_id
where t.status = 'published';

grant select on public.v_task_public to anon, authenticated;

-- Resolve which story_id bucket of published tasks applies to a room for a team:
-- 1. Team's own story_id if published tasks exist for it in this room
-- 2. Shared tasks (story_id IS NULL) if they exist in this room
-- 3. Game's default_story_id if published tasks exist for it in this room
-- 4. First available published story_id in this room (ultimate fallback)
create or replace function public.resolve_room_task_story_id(
  p_room_id uuid,
  p_team_story_id text,
  p_default_story_id text default null
)
returns text
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_fallback text;
begin
  if p_team_story_id is not null and exists (
    select 1
    from public.tasks t
    where t.room_id = p_room_id
      and t.status = 'published'
      and t.story_id = p_team_story_id
  ) then
    return p_team_story_id;
  end if;

  if exists (
    select 1
    from public.tasks t
    where t.room_id = p_room_id
      and t.status = 'published'
      and t.story_id is null
  ) then
    return null;
  end if;

  if p_default_story_id is not null and exists (
    select 1
    from public.tasks t
    where t.room_id = p_room_id
      and t.status = 'published'
      and t.story_id = p_default_story_id
  ) then
    return p_default_story_id;
  end if;

  select t.story_id into v_fallback
  from public.tasks t
  where t.room_id = p_room_id
    and t.status = 'published'
  order by t.sort_order asc
  limit 1;

  return v_fallback;
end;
$$;

-- Update get_team_state to return only the tasks for the team's active scenario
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
  v_team_story_id text;
  v_effective_story_id text;
begin
  if not exists (select 1 from public.team_members where team_id = p_team_id and device_id = p_device_id) then
    raise exception 'Not a member of this team';
  end if;

  select * into v_team from public.teams where id = p_team_id;
  select * into v_game from public.games where id = v_team.game_id;
  select count(*)::int into v_total_rooms from public.rooms where game_id = v_game.id;
  v_team_story_id := coalesce(v_team.story_id, v_game.default_story_id, 'spy-cipher');

  select coalesce(jsonb_agg(m.nickname order by m.id), '[]'::jsonb)
  into v_members
  from public.team_members m
  where m.team_id = v_team.id;

  if v_team.current_room_slug is not null then
    select * into v_room
    from public.rooms
    where game_id = v_team.game_id and slug = v_team.current_room_slug;

    if found then
      v_effective_story_id := public.resolve_room_task_story_id(
        v_room.id,
        v_team_story_id,
        v_game.default_story_id
      );

      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', t.id,
          'storyId', t.story_id,
          'sortOrder', t.sort_order,
          'title', t.title,
          'prompt', t.prompt,
          'inputType', t.input_type,
          'taskType', coalesce(t.task_type, t.input_type, 'text'),
          'taskConfig', case
            when t.task_config is null then null
            else (t.task_config - 'photoTargetDescription' - 'referencePhotoUrl')
          end,
          'mediaClue', t.media_clue,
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
      where t.room_id = v_room.id
        and t.status = 'published'
        and t.story_id is not distinct from v_effective_story_id;
    end if;
  end if;

  return jsonb_build_object(
    'mode', 'supabase',
    'gameSlug', v_game.slug,
    'gameTitle', v_game.title,
    'gameStatus', v_game.status,
    'storyId', v_team_story_id,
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

-- Update submit_answer to check room completion ONLY against the team's active scenario tasks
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
  v_game public.games%rowtype;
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
  v_effective_story_id text;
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

  select * into v_game from public.games where id = v_team.game_id;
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

    v_effective_story_id := public.resolve_room_task_story_id(
      v_room.id,
      coalesce(v_team.story_id, v_game.default_story_id, 'spy-cipher'),
      v_game.default_story_id
    );

    select count(*)::int into v_unsolved_in_room
    from public.tasks t
    left join public.team_task_progress p on p.task_id = t.id and p.team_id = v_team.id
    where t.room_id = v_room.id
      and t.status = 'published'
      and t.story_id is not distinct from v_effective_story_id
      and coalesce(p.solved, false) = false;

    if v_unsolved_in_room = 0 then
      v_room_escaped := true;
      v_new_visited := array_append(v_team.visited_rooms, v_room.slug);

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
      'escapedRoomSlug', case when v_room_escaped then v_room.slug else null end,
      'escapedRoomName', case when v_room_escaped then v_room.name else null end,
      'escapedRewardMessage', case when v_room_escaped then coalesce(v_room.reward_message, '') else null end,
      'nextRoomSlug', v_next_room.slug,
      'nextRoomName', v_next_room.name,
      'nextRoomSubtitle', v_next_room.subtitle
    );
  end if;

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

-- Update complete_verified_task to check room completion ONLY against the team's active scenario tasks
create or replace function public.complete_verified_task(
  p_team_id uuid,
  p_device_id text,
  p_task_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team public.teams%rowtype;
  v_game public.games%rowtype;
  v_member public.team_members%rowtype;
  v_task public.tasks%rowtype;
  v_room public.rooms%rowtype;
  v_prog public.team_task_progress%rowtype;
  v_unsolved_in_room int;
  v_next_room public.rooms%rowtype;
  v_room_escaped boolean := false;
  v_game_finished boolean := false;
  v_new_visited text[];
  v_effective_story_id text;
begin
  select * into v_member
  from public.team_members
  where team_id = p_team_id and device_id = p_device_id;
  if not found then
    raise exception 'Not a member of this team';
  end if;

  select * into v_team from public.teams where id = p_team_id for update;
  select * into v_game from public.games where id = v_team.game_id;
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

  if v_prog.solved then
    return jsonb_build_object('correct', true, 'alreadySolved', true, 'roomEscaped', false);
  end if;

  update public.team_task_progress
  set solved = true, solved_by = v_member.nickname, solved_at = now(), attempts = attempts + 1
  where team_id = v_team.id and task_id = v_task.id;

  insert into public.activity_events (game_id, team_id, type, message)
  values (v_team.game_id, v_team.id, 'task_solved', v_team.name || ' solved ' || v_task.title);

  v_effective_story_id := public.resolve_room_task_story_id(
    v_room.id,
    coalesce(v_team.story_id, v_game.default_story_id, 'spy-cipher'),
    v_game.default_story_id
  );

  select count(*)::int into v_unsolved_in_room
  from public.tasks t
  left join public.team_task_progress p on p.task_id = t.id and p.team_id = v_team.id
  where t.room_id = v_room.id
    and t.status = 'published'
    and t.story_id is not distinct from v_effective_story_id
    and coalesce(p.solved, false) = false;

  if v_unsolved_in_room = 0 then
    v_room_escaped := true;
    v_new_visited := array_append(v_team.visited_rooms, v_room.slug);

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
    'escapedRoomSlug', case when v_room_escaped then v_room.slug else null end,
    'escapedRoomName', case when v_room_escaped then v_room.name else null end,
    'escapedRewardMessage', case when v_room_escaped then coalesce(v_room.reward_message, '') else null end,
    'nextRoomSlug', v_next_room.slug,
    'nextRoomName', v_next_room.name,
    'nextRoomSubtitle', v_next_room.subtitle
  );
end;
$$;

revoke all on function public.complete_verified_task(uuid, text, uuid) from public;
revoke all on function public.complete_verified_task(uuid, text, uuid) from anon;
revoke all on function public.complete_verified_task(uuid, text, uuid) from authenticated;
grant execute on function public.complete_verified_task(uuid, text, uuid) to service_role;
