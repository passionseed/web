-- Elemental: the elemental_teams table accepts 2-character project names too.
--
-- 20261205120000 lowered elemental__project_name to 2 characters, but the
-- table's own CHECK (elemental_teams_project_name_check) still asked for 3.
-- A web team named "PG" now passes the function and fails the insert
-- (SQLSTATE 23514), and that error aborts the whole web team sync: since
-- then no new team, join, leave or rename has reached the island, and six
-- teams with students already in Discord have no room. Same bounds as the
-- function: 2 to 60 characters after trimming. Idempotent.

ALTER TABLE public.elemental_teams DROP CONSTRAINT IF EXISTS elemental_teams_project_name_check;
ALTER TABLE public.elemental_teams
  ADD CONSTRAINT elemental_teams_project_name_check
  CHECK (char_length(btrim(project_name)) >= 2 AND char_length(btrim(project_name)) <= 60);
