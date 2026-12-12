-- Elemental AI reviews: a machine read of each hand-in against the four judging
-- criteria, shown to staff only on /admin/hackathon/elemental/scores. It is a
-- reading aid, not a judge: it is never counted in the judges' mean.
--
-- Additive and idempotent: one new table (RLS on, admins read, no browser
-- writes). Rows are loaded by staff with the service role; the review text
-- lives only here, never in the repo.

CREATE TABLE IF NOT EXISTS public.elemental_ai_reviews (
  team_id uuid PRIMARY KEY REFERENCES public.elemental_teams (id) ON DELETE CASCADE,
  edition text NOT NULL REFERENCES public.elemental_editions (key) ON DELETE CASCADE,
  -- Blended raw scores (mean of the reviewers), 1 to 5, in CRITERIA order: works 35, evidence 30, problem 25, pitch 10.
  works numeric(3, 2) NOT NULL CHECK (works BETWEEN 1 AND 5),
  evidence numeric(3, 2) NOT NULL CHECK (evidence BETWEEN 1 AND 5),
  problem numeric(3, 2) NOT NULL CHECK (problem BETWEEN 1 AND 5),
  pitch numeric(3, 2) NOT NULL CHECK (pitch BETWEEN 1 AND 5),
  -- Each reviewer's own scores: [{"src": "Gemini", "works": 3, "evidence": 3, "problem": 3, "pitch": 3}, ...]
  reviews jsonb NOT NULL DEFAULT '[]'::jsonb,
  strongest text NULL CHECK (strongest IS NULL OR char_length(strongest) <= 2000),
  weakest text NULL CHECK (weakest IS NULL OR char_length(weakest) <= 2000),
  -- What to ask the team (second reviewer).
  doubts text NULL CHECK (doubts IS NULL OR char_length(doubts) <= 2000),
  -- Staff action: leaked tokens, faces, personal data on screen.
  attention text NULL CHECK (attention IS NULL OR char_length(attention) <= 2000),
  reviewed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS elemental_ai_reviews_edition_idx ON public.elemental_ai_reviews (edition);

DO $$
BEGIN
  ALTER TABLE public.elemental_ai_reviews ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON TABLE public.elemental_ai_reviews FROM PUBLIC, anon, authenticated, elemental_bot;
  GRANT ALL ON TABLE public.elemental_ai_reviews TO service_role;
  DROP POLICY IF EXISTS "admins read elemental_ai_reviews" ON public.elemental_ai_reviews;
  CREATE POLICY "admins read elemental_ai_reviews" ON public.elemental_ai_reviews FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
END;
$$;
