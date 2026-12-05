-- Elemental interview button (20261204150000_elemental_interview_notes.sql):
-- who may log, what a field may hold, the 2-minute repeat, the note ref the
-- canvas writer resolves, and who can read the table.
\ir helpers.psql
SELECT pg_temp.world();
-- Person 50 is linked as staff (Host or Safety in Discord: SQL sees a staff member, not a team member).
SELECT public.elemental_bot_staff_link(pg_temp.g_real(), pg_temp.staff(), pg_temp.uid(50), NULL, NULL);

-- Interview by person n in channel c, required fields only unless given.
CREATE FUNCTION pg_temp.interview(n integer, c integer, p_who text DEFAULT 'a market seller', p_last text DEFAULT 'yesterday evening',
  p_fix text DEFAULT NULL, p_cost text DEFAULT NULL, p_quote text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql AS $$
  SELECT public.elemental_bot_interview_add(pg_temp.g_real(), pg_temp.chan(c), pg_temp.uid(n), p_who, p_last, p_fix, p_cost, p_quote);
$$;

-- ---------------------------------------------------------------------------
-- A student of the team adds one; a retry within 2 minutes is the same entry.
DO $$
DECLARE
  r jsonb;
  r2 jsonb;
BEGIN
  r := pg_temp.interview(1, 1, 'a market seller', 'yesterday evening', 'writes it in a notebook', NULL, 'make it simpler');
  ASSERT (r ->> 'team_id')::uuid = pg_temp.team_id(12) AND (r ->> 'slot')::integer = 12 AND NOT (r ->> 'repeated')::boolean
     AND NOT (r ->> 'canvas_linked')::boolean AND r -> 'board_id' = 'null'::jsonb, 'add: ' || r::text;
  ASSERT position(pg_temp.uid(1) IN r::text) = 0, 'the reply names the logger';
  ASSERT (SELECT who = 'a market seller' AND last_time = 'yesterday evening' AND current_fix = 'writes it in a notebook'
            AND cost IS NULL AND quote = 'make it simpler'
          FROM public.elemental_interview_entries WHERE id = (r ->> 'id')::uuid), 'stored';
  r2 := pg_temp.interview(1, 1, '  a market   seller ', 'yesterday evening', 'writes it in a notebook', NULL, 'make it simpler');
  ASSERT (r2 ->> 'repeated')::boolean AND r2 ->> 'id' = r ->> 'id', 'repeat: ' || r2::text;
  -- Teammate person 2 logs another.
  r2 := pg_temp.interview(2, 1, 'a parent', 'this morning');
  ASSERT NOT (r2 ->> 'repeated')::boolean AND r2 ->> 'id' <> r ->> 'id', 'teammate';
  ASSERT (SELECT count(*) FROM public.elemental_interview_entries WHERE team_id = pg_temp.team_id(12)) = 2, 'two rows';
  ASSERT EXISTS (SELECT 1 FROM public.elemental_audit WHERE action = 'interview_add' AND target = r ->> 'id'), 'audited';
END $$;

-- ---------------------------------------------------------------------------
-- Who may log: a student of another team, someone never on a team, staff (Host, Safety), a non-team channel.
DO $$
BEGIN
  PERFORM pg_temp.expect_error('SELECT pg_temp.interview(3, 1)', 'not_team_member');
  PERFORM pg_temp.expect_error('SELECT pg_temp.interview(40, 1)', 'not_team_member');
  PERFORM pg_temp.expect_error('SELECT pg_temp.interview(50, 1)', 'not_team_member');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_interview_add(%L, %L, %L, %L, %L)',
    pg_temp.g_real(), pg_temp.chan(1), pg_temp.staff(), 'a', 'b'), 'not_team_member');
  PERFORM pg_temp.expect_error('SELECT pg_temp.interview(1, 99)', 'not_team_channel');
  -- The rehearsal guild cannot log into a real team's channel.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_interview_add(%L, %L, %L, %L, %L)',
    pg_temp.g_dry(), pg_temp.chan(1), pg_temp.uid(1), 'a', 'b'), 'not_team_channel');
END $$;

-- ---------------------------------------------------------------------------
-- What a field may hold: required, lengths, and no contacts in any field, each naming the bot's field.
DO $$
BEGIN
  PERFORM pg_temp.expect_error('SELECT pg_temp.interview(1, 1, ''  '', ''x'')', 'missing_field');
  ASSERT pg_temp.error_detail('SELECT pg_temp.interview(1, 1, ''  '', ''x'')') = 'who', 'missing who';
  ASSERT pg_temp.error_detail('SELECT pg_temp.interview(1, 1, ''x'', NULL)') = 'last', 'missing last';
  PERFORM pg_temp.expect_error(format('SELECT pg_temp.interview(1, 1, %L)', repeat('a', 81)), 'too_long');
  ASSERT pg_temp.error_detail(format('SELECT pg_temp.interview(1, 1, ''x'', ''y'', NULL, %L)', repeat('a', 201))) = 'cost', 'long cost';
  PERFORM pg_temp.expect_error('SELECT pg_temp.interview(1, 1, ''x'', ''call 0812345678'')', 'pii');
  ASSERT pg_temp.error_detail('SELECT pg_temp.interview(1, 1, ''x'', ''y'', ''mail a@b.co'')') = 'fix', 'pii fix';
  ASSERT pg_temp.error_detail('SELECT pg_temp.interview(1, 1, ''x'', ''y'', NULL, NULL, ''ig @someone_here'')') = 'quote', 'pii quote';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_interview_entries WHERE last_time LIKE '%0812345678%'), 'refused text stored';
END $$;

-- ---------------------------------------------------------------------------
-- The note ref: an interview resolves as kind and source 'interview' with the bot's field names;
-- tester entries still resolve as before.
DO $$
DECLARE
  v_id uuid := (SELECT id FROM public.elemental_interview_entries WHERE who = 'a market seller');
  v_tester jsonb := pg_temp.tester(1, 1);
  r record;
BEGIN
  SELECT * INTO r FROM public.elemental__note_ref('elemental-2026', v_id);
  ASSERT r.kind = 'interview' AND r.source = 'interview' AND r.team_id = pg_temp.team_id(12) AND NOT r.is_entry
     AND NOT r.removed AND r.canvas_status IS NULL, 'interview ref';
  ASSERT r.fields = jsonb_build_object('who', 'a market seller', 'last', 'yesterday evening', 'fix', 'writes it in a notebook',
                                       'cost', NULL, 'quote', 'make it simpler'), 'fields: ' || r.fields::text;
  SELECT * INTO r FROM public.elemental__note_ref('elemental-2026', (v_tester ->> 'id')::uuid);
  ASSERT r.kind = 'test' AND r.source = 'tester' AND r.is_entry, 'tester ref unchanged';
  -- Another edition never sees it.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental__note_ref(%L, %L)', 'elemental-dryrun', v_id), 'entry_not_found');
  -- The bot's canvas target reads it too.
  ASSERT public.elemental_bot_canvas_target(pg_temp.g_real(), v_id) ->> 'kind' = 'interview', 'canvas target';
END $$;

-- ---------------------------------------------------------------------------
-- Who can read and call: not anon, not authenticated (admins only through RLS); the bot calls the function only.
DO $$
BEGIN
  ASSERT NOT has_table_privilege('anon', 'public.elemental_interview_entries', 'SELECT')
     AND NOT has_table_privilege('authenticated', 'public.elemental_interview_entries', 'SELECT')
     AND NOT has_table_privilege('elemental_bot', 'public.elemental_interview_entries', 'SELECT'), 'table readable';
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.elemental_interview_entries'::regclass), 'RLS off';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_interview_add(text, text, text, text, text, text, text, text)', 'EXECUTE'), 'bot cannot call';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_interview_add(text, text, text, text, text, text, text, text)', 'EXECUTE')
     AND NOT has_function_privilege('authenticated', 'public.elemental_bot_interview_add(text, text, text, text, text, text, text, text)', 'EXECUTE'), 'users can call';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental__note_ref(text, uuid)', 'EXECUTE'), 'helper granted';
END $$;
