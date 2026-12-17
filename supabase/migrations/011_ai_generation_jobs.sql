-- Migration 011: Async AI Puzzle Generation Jobs (for Netlify Background Functions)

create table if not exists public.ai_generation_jobs (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  mode text not null default 'replace_all'
    check (mode in ('replace_all', 'replace_one', 'append')),
  replace_task_id uuid,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'completed', 'failed')),
  stage text not null default 'Queued for AI analysis...',
  model text,
  puzzle_count int,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_ai_jobs_room_created
  on public.ai_generation_jobs(room_id, created_at desc);

create index if not exists idx_ai_jobs_game_status
  on public.ai_generation_jobs(game_id, status);

alter table public.ai_generation_jobs enable row level security;

-- Add to Realtime publication if not already added
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'ai_generation_jobs'
  ) then
    alter publication supabase_realtime add table public.ai_generation_jobs;
  end if;
end $$;
