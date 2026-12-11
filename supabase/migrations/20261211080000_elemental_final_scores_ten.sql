-- Elemental final scores go from 1 to 5 to 1 to 10 (Angpao, 2026-12-11, during
-- judging). The total is still out of 100: lib/hackathon/elemental/final-score.ts
-- divides by SCORE_MAX, now 10.
--
-- Rows already saved on the old scale are doubled, so a 4 out of 5 stays 80%
-- as an 8 out of 10. Idempotent: everything runs only while the old 1 to 5
-- check is still on the table, so a second run changes nothing and never
-- doubles twice. The guard trigger is off for the UPDATE so it also works while
-- judging is locked and leaves updated_at alone.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.elemental_final_scores'::regclass
      AND conname = 'elemental_final_scores_works_check'
      AND pg_get_constraintdef(oid) LIKE '%<= 5)%'
  ) THEN
    ALTER TABLE public.elemental_final_scores DISABLE TRIGGER elemental_final_scores_guard;
    ALTER TABLE public.elemental_final_scores
      DROP CONSTRAINT elemental_final_scores_works_check,
      DROP CONSTRAINT elemental_final_scores_evidence_check,
      DROP CONSTRAINT elemental_final_scores_problem_check,
      DROP CONSTRAINT elemental_final_scores_pitch_check;
    UPDATE public.elemental_final_scores
      SET works = works * 2, evidence = evidence * 2, problem = problem * 2, pitch = pitch * 2;
    ALTER TABLE public.elemental_final_scores
      ADD CONSTRAINT elemental_final_scores_works_check CHECK (works BETWEEN 1 AND 10),
      ADD CONSTRAINT elemental_final_scores_evidence_check CHECK (evidence BETWEEN 1 AND 10),
      ADD CONSTRAINT elemental_final_scores_problem_check CHECK (problem BETWEEN 1 AND 10),
      ADD CONSTRAINT elemental_final_scores_pitch_check CHECK (pitch BETWEEN 1 AND 10);
    ALTER TABLE public.elemental_final_scores ENABLE TRIGGER elemental_final_scores_guard;
  END IF;
END;
$$;
