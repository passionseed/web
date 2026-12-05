-- Elemental workshop feedback (Big, 2026-12-05). One short form per live
-- workshop at /hackathon/elemental/feedback?w=<workshop>; staff read the
-- answers at /admin/hackathon/elemental/feedback.
--
-- Anonymous: no participant id, no email, no IP. response_id is a random id
-- the browser keeps, so a student who submits twice updates one row instead
-- of adding a second. team_name is optional and typed by the student.
--
-- Additive and idempotent. RLS on with no policies: only the service role
-- (lib/supabase/elemental-workshop-feedback.ts) reads or writes it.

CREATE TABLE IF NOT EXISTS public.elemental_workshop_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition text NOT NULL,
  workshop text NOT NULL,
  response_id uuid NOT NULL,
  overall smallint NOT NULL CHECK (overall BETWEEN 1 AND 5),
  usefulness smallint NOT NULL CHECK (usefulness BETWEEN 1 AND 5),
  pace text NOT NULL CHECK (pace IN ('slow', 'right', 'fast')),
  best text,
  improve text,
  team_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (edition, workshop, response_id)
);

CREATE INDEX IF NOT EXISTS idx_elemental_workshop_feedback_workshop
  ON public.elemental_workshop_feedback (edition, workshop, created_at DESC);

ALTER TABLE public.elemental_workshop_feedback ENABLE ROW LEVEL SECURITY;
