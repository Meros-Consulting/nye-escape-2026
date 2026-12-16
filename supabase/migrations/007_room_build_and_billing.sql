-- 007_room_build_and_billing.sql
-- Adds guided 5-step Room Build wizard state, cutscene checkpoint placement config,
-- approval timestamps, and Host-Pays entitlement tracking.

alter table public.games
  add column if not exists build_step smallint not null default 1 check (build_step between 1 and 5),
  add column if not exists routing_mode text not null default 'staggered' check (routing_mode in ('staggered', 'linear')),
  add column if not exists checkpoint_config jsonb not null default '{}'::jsonb,
  add column if not exists approved_at timestamptz,
  add column if not exists unlocked_at timestamptz,
  add column if not exists unlock_source text;

-- Existing live/lobby/ended games are already unlocked
update public.games
set unlocked_at = coalesce(unlocked_at, created_at),
    unlock_source = coalesce(unlock_source, 'legacy'),
    build_step = 5
where status in ('lobby', 'live', 'paused', 'wrap_up', 'ended')
  and unlocked_at is null;

create table if not exists public.host_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  email text,
  product_id text not null,
  game_id uuid references public.games(id) on delete set null,
  source text not null check (source in ('stripe', 'apple', 'google', 'promo', 'demo')),
  status text not null default 'active' check (status in ('active', 'expired', 'refunded')),
  stripe_session_id text unique,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_host_entitlements_user_id on public.host_entitlements(user_id);
create index if not exists idx_host_entitlements_game_id on public.host_entitlements(game_id);

alter table public.host_entitlements enable row level security;

drop policy if exists "Hosts can view own entitlements" on public.host_entitlements;
create policy "Hosts can view own entitlements"
  on public.host_entitlements
  for select
  using (auth.uid() = user_id);
