-- Add 'stillageddon' (Stillageddon) story arc to CHECK constraints and create_team RPC

do $$
declare
  c_name text;
begin
  -- Drop existing check constraint(s) on games.default_story_id
  for c_name in
    select con.conname
    from pg_constraint con
    join pg_attribute att
      on att.attrelid = con.conrelid
     and att.attnum = any(con.conkey)
    where con.conrelid = 'public.games'::regclass
      and con.contype = 'c'
      and att.attname = 'default_story_id'
  loop
    execute format('alter table public.games drop constraint %I', c_name);
  end loop;

  -- Drop existing check constraint(s) on teams.story_id
  for c_name in
    select con.conname
    from pg_constraint con
    join pg_attribute att
      on att.attrelid = con.conrelid
     and att.attnum = any(con.conkey)
    where con.conrelid = 'public.teams'::regclass
      and con.contype = 'c'
      and att.attname = 'story_id'
  loop
    execute format('alter table public.teams drop constraint %I', c_name);
  end loop;
end $$;

alter table public.games
  add constraint games_default_story_id_check
  check (default_story_id in ('zombie-outbreak', 'spy-cipher', 'time-rift', 'grand-heist', 'dino-escape', 'stillageddon'));

alter table public.teams
  add constraint teams_story_id_check
  check (story_id in ('zombie-outbreak', 'spy-cipher', 'time-rift', 'grand-heist', 'dino-escape', 'stillageddon'));

-- Update create_team RPC to accept 'stillageddon'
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
    when p_story_id in ('zombie-outbreak', 'spy-cipher', 'time-rift', 'grand-heist', 'dino-escape', 'stillageddon')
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
