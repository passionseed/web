-- HAC-117: the history of each team's board evidence. elemental_teams.evidence_boxes
-- (20261206210000_elemental_board_evidence.sql) is overwritten in place by the
-- bot's sweep, so "when did this team first fill four boxes" was lost. A
-- trigger appends one row per change; nothing else writes it. Team-level
-- only: no person, no board text. Additive and idempotent.

CREATE TABLE IF NOT EXISTS public.elemental_evidence_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  team_id uuid NOT NULL REFERENCES public.elemental_teams (id) ON DELETE CASCADE,
  edition text NOT NULL REFERENCES public.elemental_editions (key),
  boxes smallint NOT NULL CHECK (boxes BETWEEN 0 AND 127),
  previous_boxes smallint NULL CHECK (previous_boxes IS NULL OR previous_boxes BETWEEN 0 AND 127),
  at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS elemental_evidence_log_team_idx ON public.elemental_evidence_log (team_id, at);

DO $$
BEGIN
  ALTER TABLE public.elemental_evidence_log ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON TABLE public.elemental_evidence_log FROM PUBLIC, anon, authenticated, elemental_bot;
  GRANT ALL ON TABLE public.elemental_evidence_log TO service_role;
  DROP POLICY IF EXISTS "admins read elemental_evidence_log" ON public.elemental_evidence_log;
  CREATE POLICY "admins read elemental_evidence_log" ON public.elemental_evidence_log FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
END;
$$;

CREATE OR REPLACE FUNCTION public.elemental__evidence_log_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.evidence_boxes IS DISTINCT FROM OLD.evidence_boxes THEN
    INSERT INTO public.elemental_evidence_log (team_id, edition, boxes, previous_boxes, at)
    VALUES (NEW.id, NEW.edition, NEW.evidence_boxes, OLD.evidence_boxes, coalesce(NEW.evidence_at, now()));
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.elemental__evidence_log_trigger() FROM PUBLIC, anon, authenticated, elemental_bot, service_role;

DROP TRIGGER IF EXISTS elemental_teams_evidence_log ON public.elemental_teams;
CREATE TRIGGER elemental_teams_evidence_log
  AFTER UPDATE OF evidence_boxes ON public.elemental_teams
  FOR EACH ROW EXECUTE FUNCTION public.elemental__evidence_log_trigger();
