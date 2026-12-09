-- Elemental finalists (Big, 2026-12-09): Big picks the finalists by hand, and
-- the judges on Fri 11 Dec score only those teams. Staff tick a team on
-- /admin/hackathon/elemental/scores; the judge page and the judge save route
-- (lib/supabase/elemental-final-scores.ts loadScoringTeams) list only teams
-- with this set. A team does not need a hand-in to be a finalist.
-- Null: not a finalist (or staff unticked it).
--
-- Additive and idempotent: one nullable column, ADD COLUMN IF NOT EXISTS. No
-- new table, so RLS and grants are unchanged (staff write it with the service
-- role after requireAdmin, the same as elemental_final_scores).

alter table public.elemental_teams
  add column if not exists finalist_at timestamptz;

comment on column public.elemental_teams.finalist_at is
  'When staff marked the team an Elemental finalist (judged Fri 11 Dec 2026). Null: not a finalist.';
