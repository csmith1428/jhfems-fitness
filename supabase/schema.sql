-- JHFEMS Fitness: account data
--
-- Paste this whole file into Supabase > SQL Editor > New query, then Run.
-- Safe to run more than once.
--
-- One row per member per kind of data (workout history, logged sets,
-- 1-rep maxes, profile, level). Row Level Security means each signed-in
-- member can only ever read or change their own rows.

create table if not exists public.user_data (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (
    key in (
      'jhfems-workout-history',
      'jhfems-set-log',
      'jhfems-one-rep-max',
      'jhfems-profile',
      'jhfems-level'
    )
  ),
  value text not null check (char_length(value) < 2000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_data enable row level security;

drop policy if exists "Members read their own data" on public.user_data;
create policy "Members read their own data"
  on public.user_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Members add their own data" on public.user_data;
create policy "Members add their own data"
  on public.user_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Members update their own data" on public.user_data;
create policy "Members update their own data"
  on public.user_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Members delete their own data" on public.user_data;
create policy "Members delete their own data"
  on public.user_data for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Signed-in members only. Nobody signed out can touch this table.
revoke all on public.user_data from anon;
grant select, insert, update, delete on public.user_data to authenticated;
