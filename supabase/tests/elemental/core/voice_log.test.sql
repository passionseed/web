-- Elemental voice-room time log (20261207220000_elemental_voice_sessions.sql, HAC-117).
-- Made-up ids only. Times are fixed so the minute totals are exact.
\ir helpers.psql
SELECT pg_temp.setup();

CREATE TEMP TABLE t (name text PRIMARY KEY, id uuid);

DO $$
DECLARE
  a uuid := (pg_temp.team('Voice Log Lab', 'water', 1, 2) ->> 'team_id')::uuid;
  t0 timestamptz := '2026-12-07 10:00:00+07';
  room text := pg_temp.chan(101);
  hall text := pg_temp.chan(900);
  quiet jsonb := '{"self_mute": false, "self_deaf": false, "camera": false, "streaming": false}';
  muted jsonb := '{"self_mute": true, "self_deaf": false, "camera": false, "streaming": false}';
  s record;
  r jsonb;
BEGIN
  INSERT INTO t VALUES ('a', a);
  -- Everyone here said "ok" to the voice-log notice (20261208000000_elemental_voice_consent.sql).
  PERFORM public.elemental_bot_voice_consent_set(pg_temp.g_real(), pg_temp.uid(n), 'ok', 'voice-1') FROM generate_series(1, 3) n;
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), a, pg_temp.chan(1), NULL, NULL, true);
  PERFORM public.elemental_bot_team_set_voice(pg_temp.g_real(), a, room, true);

  -- Person 1 joins the team room unmuted: a stay and its first span, with who and which team.
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0, quiet) = 'opened', 'opened';
  SELECT * INTO s FROM public.elemental_voice_sessions WHERE discord_user_id = pg_temp.uid(1);
  ASSERT s.member_id IS NOT NULL AND s.member_team_id = a AND s.room_team_id = a AND NOT s.is_staff, 'who and where: ' || row_to_json(s)::text;
  ASSERT s.opened_by = 'join' AND s.left_at IS NULL, 'open';

  -- Mutes 10 minutes in: the span splits. The same state again changes nothing.
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0 + interval '10 minutes', muted) = 'state', 'state';
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0 + interval '11 minutes', muted) = 'same', 'same';
  ASSERT (SELECT count(*) FROM public.elemental_voice_spans WHERE session_id = s.id) = 2, 'two spans';
  -- Seen again at 20 minutes (in production, the 5-minute resync): within the 10-minute sighting window.
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0 + interval '20 minutes', muted) = 'same', 'seen at 20';

  -- Person 2 is there from 5 to 25 minutes.
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(2), room, t0 + interval '5 minutes', quiet) = 'opened', 'p2 opened';
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(2), room, t0 + interval '15 minutes', quiet) = 'same', 'p2 seen at 15';
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(2), NULL, t0 + interval '25 minutes', quiet) = 'closed', 'p2 closed';
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(2), NULL, t0 + interval '26 minutes', quiet) = 'none', 'leaving twice';

  -- An event older than what was seen changes nothing.
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0 + interval '9 minutes', quiet) = 'stale', 'late event';
  ASSERT (SELECT count(*) FROM public.elemental_voice_spans WHERE session_id = s.id) = 2, 'still two spans';

  -- Person 1 moves to a shared room at 30 minutes: the team-room stay ends as 'moved', and the shared room is not logged.
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), hall, t0 + interval '30 minutes', muted) = 'closed', 'left the team room';
  ASSERT (SELECT close_reason FROM public.elemental_voice_sessions WHERE id = s.id) = 'moved', 'closed as moved';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_sessions WHERE channel_id = hall), 'shared rooms are never stored';
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), hall, t0 + interval '31 minutes', quiet) = 'none', 'still not in a team room';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_spans WHERE ended_at < started_at), 'no negative span';

  -- Bad ids and unknown servers are refused.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_voice_event(%L, %L, %L, now(), %L)', pg_temp.g_real(), 'nope', room, quiet), 'bad_id');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_voice_event(%L, %L, %L, now(), %L)', '800000000000000099', pg_temp.uid(1), room, quiet), 'unknown_guild');
END $$;

-- Resync after a restart: a stay nobody is in any more closes at its last sighting; someone already in a room opens as 'resync'.
DO $$
DECLARE
  t0 timestamptz := '2026-12-07 10:00:00+07';
  room text := pg_temp.chan(101);
  r jsonb;
  s record;
BEGIN
  -- Person 3 (not an island member, e.g. staff) was seen in the team room at 40, then the bot went down.
  PERFORM public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(3), room, t0 + interval '40 minutes', '{}');
  r := public.elemental_bot_voice_resync(pg_temp.g_real(),
    jsonb_build_array(
      jsonb_build_object('user_id', pg_temp.uid(1), 'channel_id', pg_temp.chan(900), 'state', '{"self_mute": false}'::jsonb),
      jsonb_build_object('user_id', pg_temp.uid(2), 'channel_id', room, 'state', '{}'::jsonb)),
    t0 + interval '60 minutes');
  ASSERT r = '{"closed": 1, "opened": 1, "refreshed": 0}'::jsonb, 'resync counts: ' || r::text;
  SELECT * INTO s FROM public.elemental_voice_sessions WHERE discord_user_id = pg_temp.uid(3);
  ASSERT s.left_at = t0 + interval '40 minutes' AND s.close_reason = 'resync' AND s.member_id IS NULL, 'closed at last sighting: ' || row_to_json(s)::text;
  ASSERT (SELECT opened_by FROM public.elemental_voice_sessions WHERE discord_user_id = pg_temp.uid(2) AND left_at IS NULL) = 'resync', 'p2 resync-opened';

  -- Clean shutdown closes everything still open.
  ASSERT public.elemental_bot_voice_close_all(pg_temp.g_real(), t0 + interval '70 minutes') = 1, 'close_all';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_sessions WHERE left_at IS NULL), 'nothing open';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_spans WHERE ended_at IS NULL), 'no open span';
END $$;

-- Totals, students in their own room only:
--   person 1: 0-30 (unmuted 0-10), person 2: 5-25 unmuted, then 60-70 (resync) unmuted.
--   room 30 + 20 + 10 = 60; unmuted 10 + 20 + 10 = 40; together 5-25 = 20.
DO $$
DECLARE
  a uuid := (SELECT id FROM t WHERE name = 'a');
  x record;
BEGIN
  SELECT * INTO x FROM public.elemental_voice_team_totals((SELECT edition FROM public.elemental_settings WHERE guild_id = pg_temp.g_real())) WHERE team_id = a;
  ASSERT x.students_seen = 2, 'students: ' || row_to_json(x)::text;
  ASSERT x.room_minutes = 60, 'room minutes: ' || row_to_json(x)::text;
  ASSERT x.unmuted_minutes = 40, 'unmuted minutes: ' || row_to_json(x)::text;
  ASSERT x.together_minutes = 20, 'together minutes: ' || row_to_json(x)::text;
END $$;

-- Purge: the edition's voice log goes when elemental_purge_edition stamps purged_at.
DO $$
DECLARE
  v_edition text := (SELECT edition FROM public.elemental_settings WHERE guild_id = pg_temp.g_real());
BEGIN
  ASSERT EXISTS (SELECT 1 FROM public.elemental_voice_sessions WHERE edition = v_edition), 'rows before';
  UPDATE public.elemental_editions SET purged_at = now() WHERE key = v_edition;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_sessions WHERE edition = v_edition), 'sessions purged';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_spans), 'spans purged';
END $$;

-- Grants: the bot login may call its three functions and read nothing; nobody else may call them.
DO $$
BEGIN
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_voice_event(text, text, text, timestamptz, jsonb)', 'EXECUTE'), 'bot: event';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_voice_resync(text, jsonb, timestamptz)', 'EXECUTE'), 'bot: resync';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental_voice_team_totals(text)', 'EXECUTE'), 'bot: no totals';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_voice_event(text, text, text, timestamptz, jsonb)', 'EXECUTE'), 'authenticated: no event';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_voice_team_totals(text)', 'EXECUTE'), 'anon: no totals';
  ASSERT NOT has_table_privilege('elemental_bot', 'public.elemental_voice_sessions', 'SELECT'), 'bot reads no table';
  ASSERT NOT has_table_privilege('authenticated', 'public.elemental_voice_spans', 'SELECT'), 'authenticated reads no table';
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.elemental_voice_sessions'::regclass), 'RLS on sessions';
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.elemental_voice_spans'::regclass), 'RLS on spans';
END $$;
