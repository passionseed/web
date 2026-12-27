-- Elemental canvas broadcast (20261202180000): after a bot write or tombstone,
-- the saved note goes out on the board's private realtime channel as 'scene'
-- then 'saved', exactly as saved; a failed send never raises; grants match the
-- other elemental_bot_* functions.
\ir helpers.psql
SELECT pg_temp.world();

CREATE TEMP TABLE e (name text PRIMARY KEY, id uuid);

DO $$
DECLARE
  g text := pg_temp.g_real();
  b uuid := pg_temp.board('f1');
  one uuid;
  r jsonb;
  m record;
  saved jsonb;
BEGIN
  PERFORM public.elemental_bot_canvas_link(g, pg_temp.chan(1), b, 'frame-a', pg_temp.uid(1));
  one := (pg_temp.tester(1, 1) ->> 'id')::uuid;
  INSERT INTO e VALUES ('one', one);
  DELETE FROM realtime.messages;

  -- The write itself sends nothing: the broadcast is the bot's separate call.
  r := public.elemental_bot_canvas_write(g, one, pg_temp.note(one, 'frame-a', 'aA', 'aB', 1, 'who: a parent'));
  ASSERT (r ->> 'ok')::boolean, 'write: ' || r::text;
  ASSERT NOT EXISTS (SELECT 1 FROM realtime.messages), 'the write broadcast on its own';

  r := public.elemental_bot_canvas_broadcast(g, one);
  ASSERT r = '{"ok": true, "boards": 1, "failed": 0}'::jsonb, 'broadcast: ' || r::text;
  ASSERT (SELECT array_agg(event ORDER BY ctid) FROM realtime.messages) = ARRAY['scene', 'saved'], 'events in order';
  ASSERT NOT EXISTS (SELECT 1 FROM realtime.messages
                     WHERE topic <> 'whiteboard:' || b::text OR NOT private OR extension <> 'broadcast'), 'topic, private, extension';

  -- The scene carries the elements as saved (stamped by the merge), rectangle then text.
  SELECT jsonb_agg(el ORDER BY o) INTO saved
  FROM public.whiteboards w, jsonb_array_elements(w.elements) WITH ORDINALITY x(el, o)
  WHERE w.id = b AND el ->> 'id' LIKE 'el-' || one || '-%';
  SELECT * INTO m FROM realtime.messages WHERE event = 'scene';
  ASSERT m.payload = jsonb_build_object('elements', saved), 'scene payload: ' || m.payload::text;
  ASSERT m.payload -> 'elements' -> 0 -> 'customData' ->> 'createdBy' = pg_temp.owner()::text, 'saved copy, not the bot''s';
  SELECT * INTO m FROM realtime.messages WHERE event = 'saved';
  ASSERT m.payload = jsonb_build_object('ids', jsonb_build_array('el-' || one || '-r', 'el-' || one || '-t')), 'saved payload: ' || m.payload::text;

  -- Repeating is harmless: the same saved copy again.
  ASSERT (public.elemental_bot_canvas_broadcast(g, one) ->> 'boards')::integer = 1, 'repeat';

  -- A tombstone goes out too, deleted copies one version up.
  DELETE FROM realtime.messages;
  PERFORM public.elemental_bot_tester_remove(g, one, pg_temp.staff(), 'not a real test');
  r := public.elemental_bot_canvas_tombstone(g, one, pg_temp.staff());
  ASSERT (r ->> 'ok')::boolean, 'tombstone: ' || r::text;
  r := public.elemental_bot_canvas_broadcast(g, one);
  ASSERT (r ->> 'ok')::boolean AND (r ->> 'boards')::integer = 1, 'tombstone broadcast: ' || r::text;
  SELECT * INTO m FROM realtime.messages WHERE event = 'scene';
  ASSERT (SELECT bool_and((el ->> 'isDeleted')::boolean) FROM jsonb_array_elements(m.payload -> 'elements') el), 'tombstones sent';
  ASSERT m.payload -> 'elements' -> 0 = pg_temp.el(b, 'el-' || one || '-r'), 'tombstone as saved';
END $$;

-- An entry with no note on any board: nothing to send, still ok.
DO $$
DECLARE
  g text := pg_temp.g_real();
  k uuid := (pg_temp.tester(2, 1, 'a cousin', 'the night version') ->> 'id')::uuid;
  r jsonb;
BEGIN
  DELETE FROM realtime.messages;
  r := public.elemental_bot_canvas_broadcast(g, k);
  ASSERT r = '{"ok": true, "boards": 0, "failed": 0}'::jsonb, 'nothing to send: ' || r::text;
  ASSERT NOT EXISTS (SELECT 1 FROM realtime.messages), 'sent for an unwritten note';
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_canvas_broadcast(%L, %L)', g, gen_random_uuid()), 'entry_not_found');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_canvas_broadcast(%L, %L)', 'no-such-guild', k), 'unknown_guild');
END $$;

-- A send that raises (no realtime, say) never raises out of the broadcast, and the note stays saved.
CREATE OR REPLACE FUNCTION realtime.send(payload JSONB, event TEXT, topic TEXT, private BOOLEAN DEFAULT true)
RETURNS void LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'realtime is down'; END $$;
DO $$
DECLARE
  g text := pg_temp.g_real();
  b uuid := pg_temp.board('f1');
  k uuid := (pg_temp.tester(1, 1, 'a neighbour', 'the paper map') ->> 'id')::uuid;
  r jsonb;
BEGIN
  r := public.elemental_bot_canvas_write(g, k, pg_temp.note(k, 'frame-a', 'aE', 'aF', 1, 'x'));
  ASSERT (r ->> 'ok')::boolean, 'write: ' || r::text;
  r := public.elemental_bot_canvas_broadcast(g, k);
  ASSERT r = '{"ok": false, "boards": 0, "failed": 1}'::jsonb, 'failed send: ' || r::text;
  ASSERT pg_temp.copies(b, 'el-' || k || '-r') = 1, 'note kept';
  ASSERT (SELECT canvas_status FROM public.elemental_tester_entries WHERE id = k) = 'written', 'status kept';
END $$;

-- Grants: the bot and service_role only; SECURITY DEFINER with a fixed search_path.
DO $$
DECLARE
  sig text := 'public.elemental_bot_canvas_broadcast(text,uuid)';
BEGIN
  ASSERT has_function_privilege('elemental_bot', sig, 'EXECUTE') AND has_function_privilege('service_role', sig, 'EXECUTE'), 'granted';
  ASSERT NOT has_function_privilege('authenticated', sig, 'EXECUTE') AND NOT has_function_privilege('anon', sig, 'EXECUTE'), 'not for users';
  ASSERT (SELECT prosecdef AND proconfig = ARRAY['search_path=public, pg_temp'] FROM pg_proc WHERE oid = sig::regprocedure), 'definer, search_path';
END $$;
