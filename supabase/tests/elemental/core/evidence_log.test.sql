-- Elemental board evidence history (20261207130100_elemental_evidence_log.sql, HAC-117). Made-up ids only.
\ir helpers.psql
SELECT pg_temp.setup();

DO $$
DECLARE
  a uuid := (pg_temp.team('Evidence Log Lab', 'fire', 1, 2) ->> 'team_id')::uuid;
BEGIN
  UPDATE public.elemental_teams SET evidence_boxes = 3, evidence_at = '2026-12-07 10:00+07' WHERE id = a;
  UPDATE public.elemental_teams SET evidence_boxes = 3 WHERE id = a;           -- same value: no row
  UPDATE public.elemental_teams SET project_name = 'Evidence Log Lab 2' WHERE id = a;  -- other column: no row
  UPDATE public.elemental_teams SET evidence_boxes = 7, evidence_at = '2026-12-07 11:00+07' WHERE id = a;
  ASSERT (SELECT count(*) FROM public.elemental_evidence_log WHERE team_id = a) = 2, 'two changes logged';
  -- A writer that leaves evidence_at alone is stamped now, not with the old time.
  UPDATE public.elemental_teams SET evidence_boxes = 15 WHERE id = a;
  ASSERT (SELECT at FROM public.elemental_evidence_log WHERE team_id = a AND boxes = 15) = now(), 'fresh stamp';
  DELETE FROM public.elemental_evidence_log WHERE team_id = a AND boxes = 15;
  ASSERT (SELECT array_agg(boxes ORDER BY at) FROM public.elemental_evidence_log WHERE team_id = a) = ARRAY[3, 7]::smallint[], 'in order';
  ASSERT (SELECT previous_boxes FROM public.elemental_evidence_log WHERE team_id = a ORDER BY at DESC LIMIT 1) = 3, 'previous value';
  ASSERT (SELECT at FROM public.elemental_evidence_log WHERE team_id = a ORDER BY at DESC LIMIT 1) = '2026-12-07 11:00+07', 'stamped with evidence_at';
  ASSERT NOT has_table_privilege('elemental_bot', 'public.elemental_evidence_log', 'SELECT'), 'bot reads no table';
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.elemental_evidence_log'::regclass), 'RLS on';
END $$;
