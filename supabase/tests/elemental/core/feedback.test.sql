-- Elemental feedback and certificate (20261213120000_elemental_feedback.sql).
-- Students are minors: only the server (service role) reads or writes answers.
\ir helpers.psql
SELECT pg_temp.setup();

DO $$
BEGIN
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.hackathon_event_feedback'::regclass), 'RLS is on';
  ASSERT NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'hackathon_event_feedback'), 'no policies';
  ASSERT NOT has_table_privilege('anon', 'public.hackathon_event_feedback', 'SELECT'), 'anon cannot read';
  ASSERT NOT has_table_privilege('authenticated', 'public.hackathon_event_feedback', 'SELECT'), 'students cannot read';
  ASSERT NOT has_table_privilege('authenticated', 'public.hackathon_event_feedback', 'INSERT'), 'students cannot write';
END $$;
