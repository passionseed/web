-- Elemental Demo Day invitations (Big, 2026-12-08).
--
-- 30 teams are invited to the Demo Day on Sat 12 Dec, picked from the
-- qualifying pitch on Tue 8 Dec. Staff mark a team here when it is invited and
-- clear it if the team can't come and the next team takes its place. The
-- mentor "all teams" page (/hackathon/elemental/teams?show=demo) lists the
-- marked teams. Null: not invited.
--
-- Additive and idempotent: one nullable column, ADD COLUMN IF NOT EXISTS. No
-- new table, so RLS and grants are unchanged.

alter table public.elemental_teams
  add column if not exists demo_day_invited_at timestamptz;

comment on column public.elemental_teams.demo_day_invited_at is
  'When staff invited the team to the Elemental Demo Day (Sat 12 Dec 2026). Null: not invited, or the invitation was withdrawn after the team said it cannot come.';
