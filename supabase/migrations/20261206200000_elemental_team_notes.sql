-- Elemental staff notes on each team, and each staff member's onsite estimate
-- (Big, 2026-12-06: "we need a shared staffs comments page for each team. and
-- like a kind of score to % of this team going onsite. and team will sees it
-- privately"). Linear HAC-116.
--
-- The page is /hackathon/elemental/team-notes/<hackathon_event_teams.id>.
-- Hosts, Safety, Helpers, Mentors (Discord roles, checked on the server the
-- same way as /hackathon/elemental/team-boards) and site admins read every
-- note on a team and add their own. The team's own paid students read the
-- notes and the average estimate, read-only, without staff names.
--
-- elemental_team_notes: one row per note, saved with its author and time.
--   Notes are never edited from the page; staff add a new one.
-- elemental_team_onsite_scores: one row per (team, staff member), 0 to 100,
--   "how likely this team goes onsite to Demo Day". Setting it again replaces
--   the old value (upsert on the primary key).
--
-- No student data: the author is a staff account (auth user id plus the
-- display name at the time), and the body is what staff wrote about the team.
--
-- Same rules as every elemental_* table (supabase/tests/elemental/core/security.test.sql):
-- RLS on, no grants to anon, authenticated or elemental_bot, service_role keeps
-- access for the server code (which checks access first), and an admin-only
-- SELECT policy (with no grant it opens nothing).
--
-- Additive and idempotent: CREATE TABLE / INDEX IF NOT EXISTS, constraints
-- inside the CREATE, RLS enable is a no-op when already on, policies dropped
-- and recreated.

create table if not exists public.elemental_team_notes (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  hackathon_team_id uuid not null references public.hackathon_event_teams (id) on delete cascade,
  author_user_id uuid not null,
  author_name text not null check (char_length(author_name) between 1 and 80),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists elemental_team_notes_team_idx
  on public.elemental_team_notes (hackathon_team_id, created_at desc);

create table if not exists public.elemental_team_onsite_scores (
  hackathon_team_id uuid not null references public.hackathon_event_teams (id) on delete cascade,
  staff_user_id uuid not null,
  event_slug text not null,
  score smallint not null check (score between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (hackathon_team_id, staff_user_id)
);

alter table public.elemental_team_notes enable row level security;
alter table public.elemental_team_onsite_scores enable row level security;

revoke all on table public.elemental_team_notes from public, anon, authenticated, elemental_bot;
revoke all on table public.elemental_team_onsite_scores from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_team_notes to service_role;
grant all on table public.elemental_team_onsite_scores to service_role;

drop policy if exists "admins read elemental_team_notes" on public.elemental_team_notes;
create policy "admins read elemental_team_notes" on public.elemental_team_notes for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));
drop policy if exists "admins read elemental_team_onsite_scores" on public.elemental_team_onsite_scores;
create policy "admins read elemental_team_onsite_scores" on public.elemental_team_onsite_scores for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.elemental_team_notes is
  'Elemental staff notes on a team; the team reads them. Service role only (RLS on, no grants, admin-only SELECT policy).';
comment on table public.elemental_team_onsite_scores is
  'Each staff member''s 0-100 estimate that a team goes onsite to Demo Day; one per staff per team. Service role only.';
