-- Elemental onsite estimate as the judges will score (Big, 2026-12-07).
--
-- Staff and mentors now score a team on the first three final criteria
-- (lib/hackathon/elemental/guidebook.ts CRITERIA: works 35, evidence 30,
-- problem 25), each 1.0 to 5.0 in 0.1 steps. The 0-100 `score` column stays
-- and is still what the island rank reads: the app writes
-- score = round(total / 90 * 100). A row from the old quick scale has these
-- three columns null and still counts.
--
-- Additive and idempotent: nullable columns, ADD COLUMN IF NOT EXISTS,
-- constraints dropped and recreated. No new table, so RLS and grants are
-- unchanged (service role only, from 20261206200000).

alter table public.elemental_team_onsite_scores
  add column if not exists works numeric(2,1),
  add column if not exists evidence numeric(2,1),
  add column if not exists problem numeric(2,1);

alter table public.elemental_team_onsite_scores drop constraint if exists elemental_team_onsite_scores_rubric_range;
alter table public.elemental_team_onsite_scores
  add constraint elemental_team_onsite_scores_rubric_range check (
    (works is null or works between 1 and 5)
    and (evidence is null or evidence between 1 and 5)
    and (problem is null or problem between 1 and 5)
  );
