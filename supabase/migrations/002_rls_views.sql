-- NYE Escape 2026 — Deny-by-Default RLS & Safe Read Views
-- Direct browser access to base tables is blocked so accepted_answers,
-- locked hints, entry_code, and qr_token can never leak to DevTools.

alter table public.games enable row level security;
alter table public.rooms enable row level security;
alter table public.tasks enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_task_progress enable row level security;
alter table public.activity_events enable row level security;
alter table public.help_requests enable row level security;

-- Publicly safe game metadata & live activity ticker (read-only)
create policy "anon_read_games" on public.games
  for select to anon, authenticated using (true);

create policy "anon_read_activity_events" on public.activity_events
  for select to anon, authenticated using (true);

-- Safe view: published tasks WITHOUT accepted_answers, answer_parts, or locked hints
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
  jsonb_array_length(t.hints) as total_hints
from public.tasks t
join public.rooms r on r.id = t.room_id
where t.status = 'published';

grant select on public.v_task_public to anon, authenticated;

-- Safe view: TV leaderboard (no team join codes, no answers)
create or replace view public.v_leaderboard as
select
  tm.id as team_id,
  tm.game_id,
  tm.name as team_name,
  tm.current_room_slug,
  tm.current_room_unlocked,
  coalesce(array_length(tm.visited_rooms, 1), 0) as rooms_cleared,
  (
    select count(*)::int
    from public.team_task_progress p
    where p.team_id = tm.id and p.solved = true
  ) as tasks_solved,
  (
    select count(*)::int
    from public.team_members m
    where m.team_id = tm.id
  ) as member_count,
  tm.penalty_seconds,
  tm.started_at,
  tm.finished_at
from public.teams tm;

grant select on public.v_leaderboard to anon, authenticated;

-- Enable Supabase Realtime on tables that trigger client refreshes
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.games;
    alter publication supabase_realtime add table public.teams;
    alter publication supabase_realtime add table public.team_task_progress;
    alter publication supabase_realtime add table public.activity_events;
  end if;
exception
  when duplicate_object then null;
end $$;
