-- NYE Escape 2026 — Initial Schema
create extension if not exists "pgcrypto";
create extension if not exists "unaccent";

-- Shared deterministic answer normalization (mirrored in src/lib/normalize.ts)
create or replace function public.normalize_answer(raw_input text)
returns text
language sql
immutable
strict
as $$
  select upper(regexp_replace(unaccent(raw_input), '[^A-Za-z0-9]', '', 'g'));
$$;

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  status text not null default 'live'
    check (status in ('setup', 'lobby', 'live', 'paused', 'wrap_up', 'ended')),
  start_at timestamptz,
  end_at timestamptz,
  midnight_at timestamptz,
  timezone text not null default 'Europe/London',
  broadcast text,
  broadcast_at timestamptz,
  paused_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  slug text unique not null,
  name text not null,
  subtitle text,
  sort_order int not null,
  entry_code char(4) not null,
  qr_token text not null default encode(gen_random_bytes(8), 'hex'),
  reward_message text,
  photo_urls jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  sort_order int not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  title text not null,
  prompt text not null,
  input_type text not null default 'text' check (input_type in ('text', 'digits')),
  placeholder text,
  format_hint text,
  accepted_answers jsonb not null default '[]'::jsonb,
  answer_parts jsonb not null default '[]'::jsonb,
  hints jsonb not null default '[]'::jsonb,
  physical_dependencies jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  code char(4) unique not null,
  name text not null,
  rotation_index int not null default 0,
  visited_rooms text[] not null default '{}',
  current_room_slug text,
  current_room_unlocked boolean not null default false,
  room_started_at timestamptz,
  penalty_seconds int not null default 0,
  cooldown_until timestamptz,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  nickname text not null,
  device_id text not null,
  last_seen_at timestamptz not null default now(),
  unique (team_id, device_id)
);

create table if not exists public.team_task_progress (
  team_id uuid not null references public.teams(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  solved boolean not null default false,
  solved_by text,
  solved_at timestamptz,
  hints_revealed int not null default 0 check (hints_revealed >= 0 and hints_revealed <= 3),
  attempts int not null default 0,
  recent_wrong jsonb not null default '[]'::jsonb,
  last_nudge_at timestamptz,
  primary key (team_id, task_id)
);

create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  type text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.help_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  room_slug text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_rooms_game on public.rooms(game_id, sort_order);
create index if not exists idx_tasks_room on public.tasks(room_id, sort_order);
create index if not exists idx_teams_game on public.teams(game_id);
create index if not exists idx_events_game on public.activity_events(game_id, created_at desc);
