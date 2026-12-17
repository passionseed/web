-- Voice-log consent (20261208000000_elemental_voice_consent.sql, HAC-117).
-- Made-up ids only.
\ir helpers.psql
SELECT pg_temp.setup();

DO $$
DECLARE
  a uuid := (pg_temp.team('Voice Consent Lab', 'water', 1, 3) ->> 'team_id')::uuid;
  t0 timestamptz := '2026-12-07 10:00:00+07';
  room text := pg_temp.chan(301);
  v_edition text := (SELECT edition FROM public.elemental_settings WHERE guild_id = pg_temp.g_real());
  everyone jsonb;
  r jsonb;
  x record;
BEGIN
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), a, pg_temp.chan(302), NULL, NULL, true);
  PERFORM public.elemental_bot_team_set_voice(pg_temp.g_real(), a, room, true);
  everyone := (SELECT jsonb_agg(jsonb_build_object('user_id', pg_temp.uid(n), 'channel_id', room, 'state', '{}'::jsonb)) FROM generate_series(1, 3) n);

  -- No answer: nothing is written, live or by resync.
  r := to_jsonb(public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0, '{}'));
  ASSERT r = '"no_consent"'::jsonb, 'no answer, no row: ' || r::text;
  r := public.elemental_bot_voice_resync(pg_temp.g_real(), everyone, t0);
  ASSERT r = '{"closed": 0, "opened": 0, "refreshed": 0}'::jsonb, 'resync stores nobody: ' || r::text;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_sessions), 'nothing stored without an ok';

  -- Person 1 says ok, person 2 says not ok, person 3 never answers: only person 1 is logged.
  r := public.elemental_bot_voice_consent_set(pg_temp.g_real(), pg_temp.uid(1), 'ok', 'voice-1');
  ASSERT r = '{"choice": "ok", "changed": true, "deleted": 0}'::jsonb, 'ok: ' || r::text;
  PERFORM public.elemental_bot_voice_consent_set(pg_temp.g_real(), pg_temp.uid(2), 'not_ok', 'voice-1');
  r := public.elemental_bot_voice_resync(pg_temp.g_real(), everyone, t0 + interval '1 minute');
  ASSERT r = '{"closed": 0, "opened": 1, "refreshed": 0}'::jsonb, 'only the ok: ' || r::text;
  ASSERT (SELECT array_agg(discord_user_id) FROM public.elemental_voice_sessions) = ARRAY[pg_temp.uid(1)], 'only person 1 stored';
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(2), room, t0 + interval '2 minutes', '{}') = 'no_consent', 'not ok, no row';

  -- Totals: 1 ok, 1 not ok, 1 linked member who has not answered.
  SELECT * INTO x FROM public.elemental_voice_consent_totals(v_edition);
  ASSERT (x.ok, x.not_ok, x.unanswered) = (1, 1, 1), 'totals: ' || row_to_json(x)::text;

  -- Person 1 changes to not ok: their stay (and spans) are deleted, nothing open is left, and the history keeps both choices.
  r := public.elemental_bot_voice_consent_set(pg_temp.g_real(), pg_temp.uid(1), 'not_ok', 'voice-1');
  ASSERT r = '{"choice": "not_ok", "changed": true, "deleted": 1}'::jsonb, 'not ok deletes: ' || r::text;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_sessions), 'no stays left';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_spans), 'no spans left';
  ASSERT (SELECT jsonb_array_length(history) FROM public.elemental_voice_consents WHERE discord_user_id = pg_temp.uid(1)) = 2, 'history kept';
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(1), room, t0 + interval '3 minutes', '{}') = 'no_consent', 'stopped';
  -- The same choice again changes nothing but the history.
  ASSERT public.elemental_bot_voice_consent_set(pg_temp.g_real(), pg_temp.uid(1), 'not_ok', 'voice-1') ->> 'changed' = 'false', 'same choice';

  -- The notice is posted once per edition: a claim, the record, then never again.
  ASSERT public.elemental_bot_voice_notice_claim(pg_temp.g_real(), 'voice-1') = 'go', 'first claim';
  ASSERT public.elemental_bot_voice_notice_claim(pg_temp.g_real(), 'voice-1') = 'busy', 'a second start waits';
  ASSERT public.elemental_bot_voice_notice_release(pg_temp.g_real()), 'failed send releases';
  ASSERT public.elemental_bot_voice_notice_claim(pg_temp.g_real(), 'voice-1') = 'go', 'claim again after a failure';
  ASSERT public.elemental_bot_voice_notice_posted(pg_temp.g_real(), pg_temp.chan(303), '500000000000000001'), 'recorded';
  ASSERT public.elemental_bot_voice_notice_claim(pg_temp.g_real(), 'voice-1') = 'posted', 'never twice';
  UPDATE public.elemental_voice_notice_posts SET claimed_at = now() - interval '1 day';
  ASSERT public.elemental_bot_voice_notice_claim(pg_temp.g_real(), 'voice-1') = 'posted', 'not even after a day';
  ASSERT NOT public.elemental_bot_voice_notice_release(pg_temp.g_real()), 'a recorded post is never released';
  ASSERT public.elemental_bot_voice_notice_claim(pg_temp.g_dry(), 'voice-1') = 'go', 'the rehearsal edition is separate';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_voice_notice_claim(text, text)', 'EXECUTE'), 'bot: claim';

  -- HAC-122: forgetting the edition's voice log deletes every stay and choice, and then nobody is logged.
  PERFORM public.elemental_bot_voice_consent_set(pg_temp.g_real(), pg_temp.uid(3), 'ok', 'voice-1');
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(3), room, t0 + interval '4 minutes', '{}') = 'opened', 'p3 logged';
  -- A move the bot missed: seen in the team room at 4, then a resync at 8 finds them in another room. The old stay ends at 4, not 8.
  PERFORM public.elemental_bot_voice_resync(pg_temp.g_real(),
    jsonb_build_array(jsonb_build_object('user_id', pg_temp.uid(3), 'channel_id', pg_temp.chan(399), 'state', '{}'::jsonb)), t0 + interval '8 minutes');
  ASSERT (SELECT left_at FROM public.elemental_voice_sessions WHERE discord_user_id = pg_temp.uid(3)) = t0 + interval '4 minutes', 'missed move ends at the last sighting';
  ASSERT (SELECT close_reason FROM public.elemental_voice_sessions WHERE discord_user_id = pg_temp.uid(3)) = 'moved', 'closed as moved';
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_voice_forget(%L, %L)', v_edition, 'yes'), 'bad_confirm');
  r := public.elemental_voice_forget(v_edition, 'forget voice ' || v_edition);
  ASSERT r = '{"sessions": 1, "choices": 3, "asks": 0}'::jsonb, 'forget: ' || r::text;
  ASSERT public.elemental_bot_voice_event(pg_temp.g_real(), pg_temp.uid(3), room, t0 + interval '5 minutes', '{}') = 'no_consent', 'nobody after forget';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental_voice_forget(text, text)', 'EXECUTE'), 'bot: no forget';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_voice_forget(text, text)', 'EXECUTE'), 'authenticated: no forget';

  -- Bad input is refused.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_voice_consent_set(%L, %L, %L, %L)', pg_temp.g_real(), pg_temp.uid(1), 'maybe', 'voice-1'), 'bad_choice');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_voice_consent_set(%L, %L, %L, %L)', pg_temp.g_real(), 'nope', 'ok', 'voice-1'), 'bad_id');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_voice_consent_set(%L, %L, %L, %L)', pg_temp.g_real(), pg_temp.uid(1), 'ok', 'Bad Version'), 'bad_version');

  -- The purge takes the choices too, and a purged edition takes no new answer.
  UPDATE public.elemental_editions SET purged_at = now() WHERE key = v_edition;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_consents WHERE edition = v_edition), 'choices purged';
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_voice_consent_set(%L, %L, %L, %L)', pg_temp.g_real(), pg_temp.uid(1), 'ok', 'voice-1'), 'purged');

  -- Grants: the bot may answer for a click and read nothing; totals are for the service role only.
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_voice_consent_set(text, text, text, text)', 'EXECUTE'), 'bot: consent_set';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental_voice_consent_totals(text)', 'EXECUTE'), 'bot: no totals';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_voice_consent_set(text, text, text, text)', 'EXECUTE'), 'authenticated: no consent_set';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental__voice_consented(text, text)', 'EXECUTE'), 'bot: no helper';
  ASSERT NOT has_table_privilege('elemental_bot', 'public.elemental_voice_consents', 'SELECT'), 'bot reads no table';
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.elemental_voice_consents'::regclass), 'RLS on';
END $$;
