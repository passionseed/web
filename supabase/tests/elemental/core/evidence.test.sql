-- Elemental board evidence (20261206210000): the bot's evidence sync reads and writes,
-- the island's counted = filled board columns, totals' levels from the boards.
\ir helpers.psql
SELECT pg_temp.setup();

CREATE TEMP TABLE t (name text PRIMARY KEY, id uuid);
INSERT INTO t VALUES
  ('fire1', (pg_temp.team('Fire One', 'fire', 1, 2, '{10}') ->> 'team_id')::uuid),
  ('water1', (pg_temp.team('Water One', 'water', 3, 4, '{20}') ->> 'team_id')::uuid),
  ('air1', (pg_temp.team('Air One', 'air', 5, 6, '{30}') ->> 'team_id')::uuid),
  ('gone1', (pg_temp.team('Gone One', 'earth', 7, 8, '{40}') ->> 'team_id')::uuid),
  ('dry1', (pg_temp.team('Dry One', 'fire', 101, 102, '{10}', pg_temp.g_dry()) ->> 'team_id')::uuid);
CREATE FUNCTION pg_temp.tid(p_name text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM t WHERE name = p_name $$;

-- fire1's board: a team frame, one column, a written sticky with its text, and what the
-- trimmed read must leave out (a deleted note, a freedraw with points, an image, an arrow).
INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-8000-0000000000e0');
INSERT INTO public.whiteboards (id, owner_id, title, elements) VALUES
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000e0', 'Team board', jsonb_build_array(
    jsonb_build_object('id', 'frame', 'type', 'frame', 'x', 0, 'y', 0, 'width', 2800, 'height', 400, 'name', 'fire-10',
      'customData', jsonb_build_object('elementalTeam', pg_temp.tid('fire1'), 'elementalLabel', 'fire-10', 'project', true)),
    jsonb_build_object('id', 'z-target', 'type', 'rectangle', 'x', 400, 'y', 0, 'width', 380, 'height', 380, 'frameId', 'frame',
      'locked', true, 'customData', jsonb_build_object('zone', 'target', 'title', 'Target', 'minHeight', 380)),
    jsonb_build_object('id', 'n1', 'type', 'rectangle', 'x', 450, 'y', 100, 'width', 100, 'height', 80, 'frameId', 'frame',
      'updated', 1765000000000, 'customData', jsonb_build_object('updatedBy', '00000000-0000-4000-8000-0000000000e0', 'template', NULL)),
    jsonb_build_object('id', 'n1-t', 'type', 'text', 'x', 455, 'y', 105, 'width', 90, 'height', 60, 'frameId', 'frame',
      'containerId', 'n1', 'text', 'farmers near the river', 'originalText', 'farmers near the river'),
    jsonb_build_object('id', 'n2-t', 'type', 'text', 'x', 455, 'y', 200, 'width', 90, 'height', 60, 'frameId', 'frame',
      'text', 'wrapped' || chr(10) || 'line', 'originalText', 'wrapped line'),
    jsonb_build_object('id', 'gone', 'type', 'rectangle', 'x', 450, 'y', 250, 'width', 100, 'height', 80, 'isDeleted', true),
    jsonb_build_object('id', 'pen', 'type', 'freedraw', 'x', 0, 'y', 0, 'width', 10, 'height', 10, 'points', '[[0,0],[1,1]]'::jsonb),
    jsonb_build_object('id', 'pic', 'type', 'image', 'x', 0, 'y', 0, 'width', 10, 'height', 10, 'fileId', 'f1'),
    jsonb_build_object('id', 'arrow', 'type', 'arrow', 'x', 0, 'y', 0, 'width', 10, 'height', 10)
  ));
INSERT INTO public.elemental_boards (edition, board_id, element, team_id)
VALUES ('elemental-2026', '00000000-0000-4000-8000-0000000000b1', 'fire', pg_temp.tid('fire1'));

-- Columns and defaults.
DO $$
BEGIN
  ASSERT (SELECT bool_and(evidence_boxes = 0 AND evidence_at IS NULL) FROM public.elemental_teams), 'defaults';
  ASSERT (SELECT bool_and(counted = 0) FROM public.elemental_bot_island_state('elemental-2026')), 'nothing filled yet';
  ASSERT public.elemental__boxes_filled(0) = 0 AND public.elemental__boxes_filled(5) = 2
     AND public.elemental__boxes_filled(127) = 7 AND public.elemental__boxes_filled(NULL) = 0, 'popcount';
  BEGIN
    UPDATE public.elemental_teams SET evidence_boxes = 128 WHERE id = pg_temp.tid('fire1');
    RAISE EXCEPTION 'evidence_boxes took 128';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

-- The inputs: pages by slot, live teams of the edition, trimmed elements, tester flag.
DO $$
DECLARE
  els jsonb;
  ids text[];
BEGIN
  ASSERT (SELECT array_agg(slot ORDER BY slot) FROM public.elemental_bot_evidence_inputs('elemental-2026', 0, 2)) = ARRAY[10, 20], 'page 1';
  ASSERT (SELECT array_agg(slot ORDER BY slot) FROM public.elemental_bot_evidence_inputs('elemental-2026', 20, 2)) = ARRAY[30, 40], 'page 2';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_evidence_inputs('elemental-2026', 40, 2)), 'past the end';
  ASSERT (SELECT count(*) FROM public.elemental_bot_evidence_inputs('elemental-2026', 0, 0)) = 1, 'limit at least 1';
  ASSERT (SELECT count(*) FROM public.elemental_bot_evidence_inputs('elemental-dryrun')) = 1, 'rehearsal separate';
  ASSERT (SELECT elements FROM public.elemental_bot_evidence_inputs('elemental-2026') WHERE slot = 20) = '[]'::jsonb, 'no board';
  els := (SELECT elements FROM public.elemental_bot_evidence_inputs('elemental-2026') WHERE slot = 10);
  SELECT array_agg(e ->> 'id' ORDER BY o) INTO ids FROM jsonb_array_elements(els) WITH ORDINALITY AS a(e, o);
  ASSERT ids = ARRAY['frame', 'z-target', 'n1', 'n1-t', 'n2-t'], 'trimmed ids: ' || ids::text;
  -- Only the fields the rule reads: no edit times, authors, points, locks or titles.
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(els) e, jsonb_object_keys(e) k
                     WHERE k NOT IN ('id', 'type', 'x', 'y', 'width', 'height', 'frameId', 'containerId', 'text', 'originalText', 'customData')),
    'extra fields: ' || els::text;
  ASSERT els -> 2 -> 'customData' = '{"template": null}'::jsonb, 'note customData keeps template (even null), drops updatedBy: ' || (els -> 2)::text;
  ASSERT els -> 1 -> 'customData' = '{"zone": "target"}'::jsonb, 'zone kept, title dropped';
  ASSERT (els -> 0 -> 'customData') ? 'elementalTeam' AND NOT (els -> 0 -> 'customData') ? 'project', 'frame tags';
  ASSERT NOT (els -> 3) ? 'text' AND els -> 3 ->> 'originalText' = 'farmers near the river', 'text equal to originalText dropped';
  ASSERT els -> 4 ->> 'text' = 'wrapped' || chr(10) || 'line', 'wrapped text kept when it differs';
  ASSERT NOT (SELECT has_tester FROM public.elemental_bot_evidence_inputs('elemental-2026') WHERE slot = 10), 'no tester yet';
  INSERT INTO public.elemental_tester_entries (edition, team_id, counted, created_at)
  VALUES ('elemental-2026', pg_temp.tid('fire1'), true, now()), ('elemental-2026', pg_temp.tid('water1'), true, now());
  UPDATE public.elemental_tester_entries SET removed_at = now() WHERE team_id = pg_temp.tid('water1');
  ASSERT (SELECT has_tester FROM public.elemental_bot_evidence_inputs('elemental-2026') WHERE slot = 10), 'counted entry';
  ASSERT NOT (SELECT has_tester FROM public.elemental_bot_evidence_inputs('elemental-2026') WHERE slot = 20), 'removed entry';
  PERFORM pg_temp.expect_error($q$SELECT * FROM public.elemental_bot_evidence_inputs('no-such-edition')$q$, 'unknown_edition');
END $$;

-- The write: changed rows only, live teams of the edition only, all-or-nothing validation.
SELECT public.elemental_bot_team_archive(pg_temp.g_real(), pg_temp.staff(), 40);
DO $$
DECLARE
  r jsonb;
  at1 timestamptz;
BEGIN
  r := public.elemental_bot_evidence_set('elemental-2026', jsonb_build_array(
    jsonb_build_object('team_id', pg_temp.tid('fire1'), 'boxes', 1),
    jsonb_build_object('team_id', pg_temp.tid('fire1'), 'boxes', 5),      -- the last row for a team wins
    jsonb_build_object('team_id', pg_temp.tid('water1'), 'boxes', 127),
    jsonb_build_object('team_id', pg_temp.tid('air1'), 'boxes', 0),       -- unchanged
    jsonb_build_object('team_id', pg_temp.tid('dry1'), 'boxes', 3),       -- another edition
    jsonb_build_object('team_id', pg_temp.tid('gone1'), 'boxes', 3),      -- archived
    jsonb_build_object('team_id', '00000000-0000-4000-8000-00000000ffff', 'boxes', 3)));
  ASSERT r = '{"updated": 2, "unchanged": 1, "skipped": 3}'::jsonb, 'first write: ' || r::text;
  ASSERT (SELECT evidence_boxes FROM public.elemental_teams WHERE id = pg_temp.tid('fire1')) = 5, 'fire1 boxes';
  ASSERT (SELECT evidence_boxes FROM public.elemental_teams WHERE id = pg_temp.tid('dry1')) = 0, 'other edition untouched';
  ASSERT (SELECT evidence_boxes FROM public.elemental_teams WHERE id = pg_temp.tid('gone1')) = 0, 'archived untouched';
  ASSERT (SELECT evidence_at FROM public.elemental_teams WHERE id = pg_temp.tid('air1')) IS NULL, 'unchanged keeps evidence_at';
  at1 := (SELECT evidence_at FROM public.elemental_teams WHERE id = pg_temp.tid('fire1'));
  ASSERT at1 IS NOT NULL, 'evidence_at stamped';
  r := public.elemental_bot_evidence_set('elemental-2026', jsonb_build_array(
    jsonb_build_object('team_id', pg_temp.tid('fire1'), 'boxes', 5),
    jsonb_build_object('team_id', pg_temp.tid('water1'), 'boxes', 127)));
  ASSERT r = '{"updated": 0, "unchanged": 2, "skipped": 0}'::jsonb, 'repeat is a no-op: ' || r::text;
  ASSERT public.elemental_bot_evidence_set('elemental-2026', '[]'::jsonb) = '{"updated": 0, "unchanged": 0, "skipped": 0}'::jsonb, 'empty';

  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_evidence_set(%L, %L)', 'elemental-2026',
    jsonb_build_array(jsonb_build_object('team_id', pg_temp.tid('fire1'), 'boxes', 128))), 'bad_rows');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_evidence_set(%L, %L)', 'elemental-2026',
    jsonb_build_array(jsonb_build_object('team_id', pg_temp.tid('fire1'), 'boxes', -1))), 'bad_rows');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_evidence_set(%L, %L)', 'elemental-2026',
    jsonb_build_array(jsonb_build_object('team_id', pg_temp.tid('fire1'), 'boxes', 1.5))), 'bad_rows');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_evidence_set(%L, %L)', 'elemental-2026',
    jsonb_build_array(jsonb_build_object('team_id', pg_temp.tid('fire1'), 'boxes', '5'))), 'bad_rows');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_evidence_set(%L, %L)', 'elemental-2026',
    jsonb_build_array(jsonb_build_object('team_id', 'not-a-uuid', 'boxes', 1))), 'bad_rows');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_evidence_set(%L, %L)', 'elemental-2026', '{"team_id": 1}'), 'bad_rows');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_evidence_set(%L, %L)', 'elemental-2026',
    (SELECT jsonb_agg(jsonb_build_object('team_id', pg_temp.tid('fire1'), 'boxes', 1)) FROM generate_series(1, 501))), 'bad_rows');
  PERFORM pg_temp.expect_error($q$SELECT public.elemental_bot_evidence_set('no-such-edition', '[]')$q$, 'unknown_edition');
  -- A refused call wrote nothing.
  ASSERT (SELECT evidence_boxes FROM public.elemental_teams WHERE id = pg_temp.tid('fire1')) = 5, 'refused call wrote';
END $$;

-- The island: counted = filled columns; boxes and testers on the new reads.
DO $$
DECLARE
  cols text[];
BEGIN
  ASSERT (SELECT counted FROM public.elemental_bot_island_state('elemental-2026') WHERE slot = 10) = 2, 'fire1 stage';
  ASSERT (SELECT counted FROM public.elemental_bot_island_state('elemental-2026') WHERE slot = 20) = 7, 'water1 stage';
  ASSERT (SELECT counted FROM public.elemental_island_public('elemental-2026') WHERE slot = 30) = 0, 'air1 stage';
  ASSERT (SELECT boxes FROM public.elemental_island_public_evidence('elemental-2026') WHERE slot = 10) = 5, 'public boxes';
  ASSERT (SELECT counted FROM public.elemental_island_public_evidence('elemental-2026') WHERE slot = 20) = 7, 'public counted';
  ASSERT (SELECT count(*) FROM public.elemental_island_public_evidence('elemental-2026')) = 3, 'live teams only';
  ASSERT (SELECT testers FROM public.elemental_bot_island_evidence('elemental-2026') WHERE slot = 10) = 1, 'fire1 testers';
  ASSERT (SELECT testers FROM public.elemental_bot_island_evidence('elemental-2026') WHERE slot = 20) = 0, 'removed entry not a tester';
  ASSERT (SELECT boxes FROM public.elemental_bot_island_evidence('elemental-2026') WHERE slot = 20) = 127, 'bot boxes';
  SELECT array_agg(name) INTO cols
  FROM pg_proc p, unnest(p.proargnames, p.proargmodes) AS a(name, mode)
  WHERE p.oid = 'public.elemental_island_public_evidence(text)'::regprocedure AND a.mode = 't';
  ASSERT cols = ARRAY['slot', 'element', 'project_name', 'counted', 'lit', 'badges', 'boxes'], 'public columns: ' || cols::text;
  SELECT array_agg(name) INTO cols
  FROM pg_proc p, unnest(p.proargnames, p.proargmodes) AS a(name, mode)
  WHERE p.oid = 'public.elemental_island_public(text)'::regprocedure AND a.mode = 't';
  ASSERT cols = ARRAY['slot', 'element', 'project_name', 'counted', 'lit', 'badges'], 'old public columns unchanged: ' || cols::text;
END $$;

-- Totals: levels from the boards; tester numbers as before.
DO $$
DECLARE
  d jsonb := public.elemental_bot_totals('elemental-2026');
BEGIN
  ASSERT d -> 'levels' = '{"water": 7, "earth": 0, "air": 0, "fire": 2, "aether": 0}'::jsonb, 'levels: ' || (d -> 'levels')::text;
  ASSERT (d ->> 'helped')::integer = 1 AND (d ->> 'helped_today')::integer = 1, 'helped counts counted entries: ' || d::text;
  ASSERT d -> 'deltas' = '{"water": 0, "earth": 0, "air": 0, "fire": 1, "aether": 0}'::jsonb, 'deltas: ' || (d -> 'deltas')::text;
  ASSERT d ->> 'top_element' = 'fire', 'top element by tests';
  ASSERT d -> 'teams' = '{"water": 1, "earth": 0, "air": 1, "fire": 1, "aether": 0}'::jsonb, 'teams: ' || (d -> 'teams')::text;
END $$;

-- The bot role: the three evidence functions, not the service-role read.
SET ROLE elemental_bot;
DO $$
BEGIN
  PERFORM * FROM public.elemental_bot_evidence_inputs('elemental-2026');
  PERFORM * FROM public.elemental_bot_island_evidence('elemental-2026');
  ASSERT (public.elemental_bot_evidence_set('elemental-2026', '[]'::jsonb) ->> 'updated')::integer = 0, 'bot can write';
  BEGIN
    PERFORM * FROM public.elemental_island_public_evidence('elemental-2026');
    RAISE EXCEPTION 'elemental_bot read the service-role island';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.elemental__evidence_elements('[]'::jsonb);
    RAISE EXCEPTION 'elemental_bot ran a helper';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;
