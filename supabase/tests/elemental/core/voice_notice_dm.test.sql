-- Voice-log notice by DM (20261208010000_elemental_voice_notice_dm.sql, HAC-117).
-- Made-up ids only.
\ir helpers.psql
SELECT pg_temp.setup();

DO $$
DECLARE
  a uuid := (pg_temp.team('Voice DM Lab', 'water', 1, 3) ->> 'team_id')::uuid;
  room text := pg_temp.chan(401);
  hall text := pg_temp.chan(499);
  v_edition text := (SELECT edition FROM public.elemental_settings WHERE guild_id = pg_temp.g_real());
  r jsonb;
BEGIN
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), a, pg_temp.chan(402), NULL, NULL, true);
  PERFORM public.elemental_bot_team_set_voice(pg_temp.g_real(), a, room, true);

  -- Shared rooms never trigger a DM, and nothing is stored for them.
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(1), hall) = 'not_team_room', 'shared room';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_notice_asks), 'nothing stored';

  -- Someone who answered in #news is never DMed.
  PERFORM public.elemental_bot_voice_consent_set(pg_temp.g_real(), pg_temp.uid(2), 'not_ok', 'voice-1');
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(2), room) = 'answered', 'answered: no DM';

  -- One DM only: the first join claims, a second join (or a restart's resync) finds it asked.
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(1), room) = 'go', 'first join';
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(1), room) = 'asked', 'second join';
  ASSERT public.elemental_bot_voice_notice_dm_result(pg_temp.g_real(), pg_temp.uid(1), 'sent'), 'sent';
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(1), room) = 'asked', 'after a restart';
  -- Only that they were asked, when, and the outcome: no room, no time in it.
  ASSERT (SELECT array_agg(column_name::text ORDER BY column_name) FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'elemental_voice_notice_asks')
       = ARRAY['asked_at', 'discord_user_id', 'edition', 'outcome', 'outcome_at'], 'no room stored';

  -- DMs closed: recorded, never retried. A rate-limited claim is released and asked again later.
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(3), room) = 'go', 'p3 claim';
  ASSERT public.elemental_bot_voice_notice_dm_result(pg_temp.g_real(), pg_temp.uid(3), 'closed'), 'closed';
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(3), room) = 'asked', 'closed is not retried';
  ASSERT NOT public.elemental_bot_voice_notice_dm_result(pg_temp.g_real(), pg_temp.uid(3), 'release'), 'a recorded outcome is never released';
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(4), room) = 'go', 'p4 claim';
  ASSERT public.elemental_bot_voice_notice_dm_result(pg_temp.g_real(), pg_temp.uid(4), 'release'), 'released';
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(4), room) = 'go', 'asked again after a release';
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_voice_notice_dm_result(%L, %L, %L)', pg_temp.g_real(), pg_temp.uid(4), 'maybe'), 'bad_outcome');

  -- A DM button press records the choice exactly like the #news buttons (same function, the server id from the button).
  r := public.elemental_bot_voice_consent_set(pg_temp.g_real(), pg_temp.uid(1), 'ok', 'voice-1');
  ASSERT r ->> 'choice' = 'ok', 'DM press recorded';

  -- Forget deletes the asks too, and so does the purge.
  r := public.elemental_voice_forget(v_edition, 'forget voice ' || v_edition);
  ASSERT (r ->> 'asks')::integer = 3, 'forget asks: ' || r::text;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_notice_asks), 'asks gone';
  PERFORM public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(1), room);
  UPDATE public.elemental_editions SET purged_at = now() WHERE key = v_edition;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_voice_notice_asks), 'purged asks';
  ASSERT public.elemental_bot_voice_notice_dm_claim(pg_temp.g_real(), pg_temp.uid(1), room) = 'purged', 'no asks after a purge';

  -- Grants and RLS.
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_voice_notice_dm_claim(text, text, text)', 'EXECUTE'), 'bot: claim';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_voice_notice_dm_claim(text, text, text)', 'EXECUTE'), 'authenticated: no claim';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental_voice_forget(text, text)', 'EXECUTE'), 'bot: no forget';
  ASSERT NOT has_table_privilege('elemental_bot', 'public.elemental_voice_notice_asks', 'SELECT'), 'bot reads no table';
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.elemental_voice_notice_asks'::regclass), 'RLS on';
END $$;
