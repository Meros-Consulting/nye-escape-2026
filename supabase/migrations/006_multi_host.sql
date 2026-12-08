-- Multi-Host Escape Setup, Invite-Only Hosts & Per-Game Room Slugs

-- 1. Helper: generate a 6-character unambiguous uppercase game join code
create or replace function public.generate_game_join_code()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  i int;
begin
  loop
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, floor(random() * length(alphabet) + 1)::int, 1);
    end loop;
    exit when not exists (select 1 from public.games where join_code = candidate);
  end loop;
  return candidate;
end;
$$;

-- 2. Extend public.games with host ownership, short join code, and archive timestamp
alter table public.games
  add column if not exists owner_id uuid references auth.users(id) on delete set null,
  add column if not exists join_code text,
  add column if not exists archived_at timestamptz;

update public.games
set join_code = public.generate_game_join_code()
where join_code is null;

alter table public.games
  alter column join_code set default public.generate_game_join_code(),
  alter column join_code set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'games_join_code_key'
  ) then
    alter table public.games add constraint games_join_code_key unique (join_code);
  end if;
end $$;

create index if not exists idx_games_owner on public.games(owner_id, created_at desc);

-- 3. Invite-only host allowlist table (managed via service role / super-admin)
create table if not exists public.host_invites (
  email text primary key,
  role text not null default 'host' check (role in ('host', 'super_admin')),
  invited_by uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

alter table public.host_invites enable row level security;

-- 4. Scope room slugs per game instead of globally unique
alter table public.rooms drop constraint if exists rooms_slug_key;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'rooms_game_id_slug_key'
  ) then
    alter table public.rooms add constraint rooms_game_id_slug_key unique (game_id, slug);
  end if;
end $$;

-- 5. Update create_team to return gameSlug
create or replace function public.create_team(
  p_game_slug text,
  p_team_name text,
  p_nickname text,
  p_device_id text,
  p_story_id text default null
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
  v_story_id text;
begin
  select * into v_game from public.games where slug = p_game_slug;
  if not found then
    raise exception 'Game not found';
  end if;

  if v_game.archived_at is not null then
    raise exception 'This escape has been archived';
  end if;

  v_story_id := case
    when p_story_id in ('zombie-outbreak', 'spy-cipher', 'time-rift', 'grand-heist')
      then p_story_id
    else coalesce(v_game.default_story_id, 'spy-cipher')
  end;

  select count(*)::int into v_team_count from public.teams where game_id = v_game.id;

  select * into v_start_room
  from public.rooms
  where game_id = v_game.id
  order by sort_order asc
  offset (v_team_count % greatest((select count(*) from public.rooms where game_id = v_game.id), 1))
  limit 1;

  if not found then
    raise exception 'This escape does not have any rooms configured yet';
  end if;

  v_code := public.generate_team_code();

  insert into public.teams (
    game_id, code, name, story_id, rotation_index, current_room_slug, current_room_unlocked
  )
  values (
    v_game.id, v_code, trim(p_team_name), v_story_id, v_team_count, v_start_room.slug, false
  )
  returning id into v_team_id;

  insert into public.team_members (team_id, nickname, device_id)
  values (v_team_id, trim(p_nickname), p_device_id);

  insert into public.activity_events (game_id, team_id, type, message)
  values (v_game.id, v_team_id, 'team_joined', trim(p_team_name) || ' entered the game');

  return jsonb_build_object(
    'teamId', v_team_id,
    'teamCode', v_code,
    'teamName', trim(p_team_name),
    'nickname', trim(p_nickname),
    'storyId', v_story_id,
    'gameSlug', v_game.slug
  );
end;
$$;

-- 6. Update join_team to also return gameSlug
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
  v_game public.games%rowtype;
  v_member_count int;
  v_existing public.team_members%rowtype;
begin
  select * into v_team from public.teams where code = upper(trim(p_team_code));
  if not found then
    raise exception 'Team code not found';
  end if;

  select * into v_game from public.games where id = v_team.game_id;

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
        'nickname', v_existing.nickname,
        'gameSlug', v_game.slug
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
    'nickname', trim(p_nickname),
    'gameSlug', v_game.slug
  );
end;
$$;

-- 7. Fix unlock_room to scope room lookup by game_id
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

  select * into v_expected
  from public.rooms
  where game_id = v_team.game_id and slug = v_team.current_room_slug;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'All rooms are already cleared!');
  end if;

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

-- 8. Fix get_team_state to scope room lookup by game_id and include gameSlug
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
