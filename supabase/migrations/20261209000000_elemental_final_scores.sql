-- Elemental final scores (HAC-107, Big 2026-12-07 "go scores."): judges score
-- each handed-in team on Fri 11 Dec against the four guidebook criteria
-- (lib/hackathon/elemental/guidebook.ts CRITERIA). One row per judge per team,
-- raw 1 to 5 scores only; the weighted total is computed in code
-- (lib/hackathon/elemental/final-score.ts), so a formula change needs no migration.
--
-- Additive and idempotent: one new table (RLS on, admins read, no browser
-- writes), one nullable column on elemental_editions (the staff lock), one
-- trigger that refuses every write while the edition is locked.

ALTER TABLE public.elemental_editions ADD COLUMN IF NOT EXISTS final_scores_locked_at timestamptz NULL;

CREATE TABLE IF NOT EXISTS public.elemental_final_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition text NOT NULL REFERENCES public.elemental_editions (key) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.elemental_teams (id) ON DELETE CASCADE,
  -- Who scored: a problem owner's org slug ("org:<slug>", from their signed
  -- session or link) or a staff account ("staff:<auth uid>"). Never a typed name.
  judge text NOT NULL CHECK (judge ~ '^(org:[a-z0-9][a-z0-9-]{1,47}|staff:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'),
  -- CRITERIA in order: works 35, evidence 30, problem 25, pitch 10 points.
  works smallint NOT NULL CHECK (works BETWEEN 1 AND 5),
  evidence smallint NOT NULL CHECK (evidence BETWEEN 1 AND 5),
  problem smallint NOT NULL CHECK (problem BETWEEN 1 AND 5),
  pitch smallint NOT NULL CHECK (pitch BETWEEN 1 AND 5),
  comment text NULL CHECK (comment IS NULL OR char_length(comment) <= 2000),
  -- The staff account that typed this row for the judge; null when the judge saved it.
  entered_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (team_id, judge)
);

CREATE INDEX IF NOT EXISTS elemental_final_scores_edition_idx ON public.elemental_final_scores (edition, judge);

DO $$
BEGIN
  ALTER TABLE public.elemental_final_scores ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON TABLE public.elemental_final_scores FROM PUBLIC, anon, authenticated, elemental_bot;
  GRANT ALL ON TABLE public.elemental_final_scores TO service_role;
  DROP POLICY IF EXISTS "admins read elemental_final_scores" ON public.elemental_final_scores;
  CREATE POLICY "admins read elemental_final_scores" ON public.elemental_final_scores FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
END;
$$;

/** Refuses writes while the edition is locked, and a row whose team is in another edition. */
CREATE OR REPLACE FUNCTION public.elemental__final_scores_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_edition text := CASE WHEN tg_op = 'DELETE' THEN OLD.edition ELSE NEW.edition END;
BEGIN
  -- A delete cascading from a removed team (or edition) goes through: the parent
  -- row is already gone when the cascade runs, so this only stops direct deletes.
  IF EXISTS (SELECT 1 FROM public.elemental_editions WHERE key = v_edition AND final_scores_locked_at IS NOT NULL)
     AND (tg_op <> 'DELETE' OR EXISTS (SELECT 1 FROM public.elemental_teams WHERE id = OLD.team_id)) THEN
    RAISE EXCEPTION 'elemental_final_scores_locked' USING ERRCODE = 'P0001';
  END IF;
  IF tg_op = 'UPDATE' AND OLD.edition IS DISTINCT FROM NEW.edition THEN
    IF EXISTS (SELECT 1 FROM public.elemental_editions WHERE key = OLD.edition AND final_scores_locked_at IS NOT NULL) THEN
      RAISE EXCEPTION 'elemental_final_scores_locked' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  IF tg_op = 'DELETE' THEN
    RETURN OLD;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.elemental_teams WHERE id = NEW.team_id AND edition = NEW.edition) THEN
    RAISE EXCEPTION 'elemental_final_scores_wrong_edition' USING ERRCODE = 'P0001';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.elemental__final_scores_guard() FROM PUBLIC, anon, authenticated, elemental_bot;

DROP TRIGGER IF EXISTS elemental_final_scores_guard ON public.elemental_final_scores;
CREATE TRIGGER elemental_final_scores_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.elemental_final_scores
  FOR EACH ROW EXECUTE FUNCTION public.elemental__final_scores_guard();
