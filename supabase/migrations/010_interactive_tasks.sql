-- Migration 010: Photo-Native Interactive Tasks, Difficulty, Typo Forgiveness & Verified Photo Solve

-- 1. Add difficulty preference to games
alter table public.games
  add column if not exists difficulty text not null default 'party'
    check (difficulty in ('family', 'party', 'enthusiast'));

-- 2. Add interactive mechanic columns to tasks (backward-compatible defaults)
alter table public.tasks
  add column if not exists task_type text not null default 'text'
    check (task_type in ('text', 'digits', 'dial_lock', 'color_sequence', 'choice', 'sequence', 'photo_match')),
  add column if not exists task_config jsonb,
  add column if not exists media_clue jsonb;

-- Backfill existing digit tasks to task_type = 'digits'
update public.tasks
set task_type = 'digits'
where input_type = 'digits' and task_type = 'text';

-- 3. Update get_team_state to expose taskType, safe taskConfig (strips secret photoTargetDescription/referencePhotoUrl), and mediaClue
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
    select * into v_room
    from public.rooms
    where game_id = v_team.game_id and slug = v_team.current_room_slug;

    if found then
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', t.id,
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
      where t.room_id = v_room.id and t.status = 'published';
    end if;
  end if;

  return jsonb_build_object(
    'mode', 'supabase',
    'gameSlug', v_game.slug,
    'gameTitle', v_game.title,
    'gameStatus', v_game.status,
    'storyId', coalesce(v_team.story_id, v_game.default_story_id, 'spy-cipher'),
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

-- 4. Server-only helper RPC for completing a Vision-verified photo_match task atomically
-- (Called by /api/ai/verify-photo-task using the service-role client)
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
  v_member public.team_members%rowtype;
  v_task public.tasks%rowtype;
  v_room public.rooms%rowtype;
  v_prog public.team_task_progress%rowtype;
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

  select count(*)::int into v_unsolved_in_room
  from public.tasks t
  left join public.team_task_progress p on p.task_id = t.id and p.team_id = v_team.id
  where t.room_id = v_room.id and t.status = 'published' and coalesce(p.solved, false) = false;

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

-- Restrict complete_verified_task to service_role only so guests cannot invoke it directly
revoke all on function public.complete_verified_task(uuid, text, uuid) from public;
revoke all on function public.complete_verified_task(uuid, text, uuid) from anon;
revoke all on function public.complete_verified_task(uuid, text, uuid) from authenticated;
grant execute on function public.complete_verified_task(uuid, text, uuid) to service_role;
