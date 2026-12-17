-- Elemental final scores (20261209000000_elemental_final_scores.sql, HAC-107). Made-up ids only.
\ir helpers.psql
SELECT pg_temp.setup();

DO $$
DECLARE
  a uuid := (pg_temp.team('Final Score Lab', 'earth', 1, 2) ->> 'team_id')::uuid;
  ed text := (SELECT edition FROM public.elemental_teams WHERE id = a);
  ok boolean;
BEGIN
  INSERT INTO public.elemental_final_scores (edition, team_id, judge, works, evidence, problem, pitch)
  VALUES (ed, a, 'org:green-lab', 10, 4, 3, 2);
  INSERT INTO public.elemental_final_scores (edition, team_id, judge, works, evidence, problem, pitch, entered_by)
  VALUES (ed, a, 'staff:00000000-0000-4000-8000-000000000001', 3, 3, 3, 3, '00000000-0000-4000-8000-000000000001');
  ASSERT (SELECT count(*) FROM public.elemental_final_scores WHERE team_id = a) = 2, 'two judges';

  -- One row per judge per team.
  BEGIN
    INSERT INTO public.elemental_final_scores (edition, team_id, judge, works, evidence, problem, pitch) VALUES (ed, a, 'org:green-lab', 1, 1, 1, 1);
    RAISE EXCEPTION 'duplicate judge row accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  -- Scores 1 to 10 only; judge is a slug or a staff uid, never a typed name.
  BEGIN
    INSERT INTO public.elemental_final_scores (edition, team_id, judge, works, evidence, problem, pitch) VALUES (ed, a, 'org:other', 11, 1, 1, 1);
    RAISE EXCEPTION 'score 11 accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.elemental_final_scores (edition, team_id, judge, works, evidence, problem, pitch) VALUES (ed, a, 'Khun Somchai', 1, 1, 1, 1);
    RAISE EXCEPTION 'free-typed judge accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Lock: no insert, update or delete until staff unlock.
  UPDATE public.elemental_editions SET final_scores_locked_at = now() WHERE key = ed;
  ok := false;
  BEGIN
    UPDATE public.elemental_final_scores SET works = 1 WHERE team_id = a AND judge = 'org:green-lab';
  EXCEPTION WHEN raise_exception THEN ok := SQLERRM = 'elemental_final_scores_locked';
  END;
  ASSERT ok, 'update refused while locked';
  ok := false;
  BEGIN
    INSERT INTO public.elemental_final_scores (edition, team_id, judge, works, evidence, problem, pitch) VALUES (ed, a, 'org:late-lab', 2, 2, 2, 2);
  EXCEPTION WHEN raise_exception THEN ok := true;
  END;
  ASSERT ok, 'insert refused while locked';
  ok := false;
  BEGIN
    DELETE FROM public.elemental_final_scores WHERE team_id = a;
  EXCEPTION WHEN raise_exception THEN ok := true;
  END;
  ASSERT ok, 'delete refused while locked';
  ASSERT (SELECT works FROM public.elemental_final_scores WHERE team_id = a AND judge = 'org:green-lab') = 10, 'score unchanged';

  UPDATE public.elemental_editions SET final_scores_locked_at = NULL WHERE key = ed;
  UPDATE public.elemental_final_scores SET works = 4 WHERE team_id = a AND judge = 'org:green-lab';
  ASSERT (SELECT works FROM public.elemental_final_scores WHERE team_id = a AND judge = 'org:green-lab') = 4, 'unlocked again';

  -- Removing the team still removes its scores while locked (cascade, not a judge's delete).
  UPDATE public.elemental_editions SET final_scores_locked_at = now() WHERE key = ed;
  DELETE FROM public.elemental_teams WHERE id = a;
  ASSERT (SELECT count(*) FROM public.elemental_final_scores WHERE team_id = a) = 0, 'cascade passes the lock';
  UPDATE public.elemental_editions SET final_scores_locked_at = NULL WHERE key = ed;

  ASSERT NOT has_table_privilege('anon', 'public.elemental_final_scores', 'SELECT'), 'anon reads nothing';
  ASSERT NOT has_table_privilege('authenticated', 'public.elemental_final_scores', 'INSERT'), 'browser cannot write';
  ASSERT NOT has_table_privilege('elemental_bot', 'public.elemental_final_scores', 'SELECT'), 'bot reads no table';
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.elemental_final_scores'::regclass), 'RLS on';
END $$;
