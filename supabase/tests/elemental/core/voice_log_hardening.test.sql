-- Voice log hardening (20261207230000_elemental_voice_log_hardening.sql, HAC-117).
-- Made-up ids only. Times are fixed so the minute totals are exact.
\ir helpers.psql
SELECT pg_temp.setup();

DO $$
DECLARE
  a uuid := (pg_temp.team('Voice Gap Lab', 'water', 1, 2) ->> 'team_id')::uuid;
  t0 timestamptz := '2026-12-07 10:00:00+07';
  room text := pg_temp.chan(201);
  v_edition text := (SELECT edition FROM public.elemental_settings WHERE guild_id = pg_temp.g_real());
  here jsonb;
  r jsonb;
  x record;
BEGIN
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), a, pg_temp.chan(202), NULL, NULL, true);
  PERFORM public.elemental_bot_team_set_voice(pg_temp.g_real(), a, room, true);
  -- Everyone here said "ok" to the voice-log notice (20261208000000_elemental_voice_consent.sql).
  PERFORM public.elemental_bot_voice_consent_set(pg_temp.g_real(), pg_temp.uid(n), 'ok', 'voice-1') FROM generate_series(1, 3) n;
  here := jsonb_build_array(jsonb_build_object('user_id', pg_temp.uid(1), 'channel_id', room, 'state', '{}'::jsonb));

  -- (2) A missed stretch is not credited. Seen at 0 and 5 minutes, then the bot
  -- was blind until a resync at 4 hours: the first stay ends at 5 minutes and a
  -- fresh one starts at 4 hours.
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0, '{}') = 'opened', 'opened';
  r := public.elemental_bot_voice_resync(pg_temp.g_real(), here, t0 + interval '5 minutes');
  ASSERT r = '{"closed": 0, "opened": 0, "refreshed": 1}'::jsonb, 'refreshed: ' || r::text;
  r := public.elemental_bot_voice_resync(pg_temp.g_real(), here, t0 + interval '4 hours');
  ASSERT r = '{"closed": 0, "opened": 1, "refreshed": 0}'::jsonb, 'reopened after the gap: ' || r::text;
  ASSERT (SELECT left_at FROM public.elemental_voice_sessions WHERE discord_user_id = pg_temp.uid(1) AND close_reason = 'resync')
    = t0 + interval '5 minutes', 'old stay ends at its last sighting';
  ASSERT (SELECT joined_at FROM public.elemental_voice_sessions WHERE discord_user_id = pg_temp.uid(1) AND left_at IS NULL)
    = t0 + interval '4 hours', 'fresh stay from the resync';

  -- A live leave after another blind hour: the stay ends at its last sighting, not at the leave.
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), NULL, t0 + interval '5 hours', '{}') = 'none', 'leave after a gap';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_sessions WHERE left_at IS NULL), 'nothing open';
  ASSERT (SELECT max(left_at) FROM public.elemental_voice_sessions) = t0 + interval '4 hours', 'closed at 4 hours';
  SELECT * INTO x FROM public.elemental_voice_team_totals(v_edition) WHERE team_id = a;
  ASSERT x.room_minutes = 5, 'only the seen 5 minutes count: ' || row_to_json(x)::text;

  -- (3) Shutdown after Discord went quiet credits nothing unseen. Person 2 last
  -- seen at 6 hours, person 1 at 7:55; the bot stops at 8 hours.
  PERFORM public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(2), room, t0 + interval '6 hours', '{}');
  PERFORM public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0 + interval '7 hours 55 minutes', '{}');
  ASSERT public.elemental_bot_voice_close_all(pg_temp.g_real(), t0 + interval '8 hours') = 2, 'close_all';
  ASSERT (SELECT left_at FROM public.elemental_voice_sessions WHERE discord_user_id = pg_temp.uid(2))
    = t0 + interval '6 hours', 'unseen stay ends at its last sighting';
  ASSERT (SELECT left_at FROM public.elemental_voice_sessions WHERE discord_user_id = pg_temp.uid(1) AND close_reason = 'bot_stop')
    = t0 + interval '8 hours', 'a stay seen just now ends at the stop';

  -- (1) A purged edition refuses writes: a live join and a resync after the purge store nothing.
  UPDATE public.elemental_editions SET purged_at = now() WHERE key = v_edition;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_sessions), 'purged';
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0 + interval '9 hours', '{}') = 'purged', 'live join refused';
  r := public.elemental_bot_voice_resync(pg_temp.g_real(), here, t0 + interval '9 hours');
  ASSERT r = '{"closed": 0, "opened": 0, "refreshed": 0}'::jsonb, 'resync stores nothing: ' || r::text;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_sessions), 'still nothing stored';
  ASSERT public.elemental_bot_voice_close_all(pg_temp.g_real(), t0 + interval '9 hours') = 0, 'close_all after the purge does nothing';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_spans), 'no spans';

  -- The helper is not callable from outside.
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental__voice_edition_open(text)', 'EXECUTE'), 'bot: no helper';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental__voice_edition_open(text)', 'EXECUTE'), 'authenticated: no helper';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_voice_close_all(text, timestamptz)', 'EXECUTE'), 'bot: close_all kept';
END $$;
