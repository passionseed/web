-- Elemental mentor DMs (20261209020000_elemental_mentor_dm.sql). Made-up ids only.
\ir helpers.psql
SELECT pg_temp.setup();

DO $$
DECLARE
  t jsonb := pg_temp.team('Mentor DM Lab', 'fire', 71, 73);
  team_id uuid := (t ->> 'team_id')::uuid;
  mentor_disc text := pg_temp.uid(98);
  mentor uuid;
  other uuid;
  silent uuid;
  b_ask uuid;
  b_brief uuid;
  b_far uuid;
  b_past uuid;
  b_early uuid;
  b_silent uuid;
  r jsonb;
  n integer;
BEGIN
  INSERT INTO public.mentor_profiles (user_id, full_name, email, is_approved, discord_user_id)
  VALUES (gen_random_uuid(), 'DM Mentor', 'dm.mentor@example.invalid', true, mentor_disc) RETURNING id INTO mentor;
  INSERT INTO public.mentor_profiles (user_id, full_name, email, is_approved, discord_user_id)
  VALUES (gen_random_uuid(), 'Other Mentor', 'other.mentor@example.invalid', true, pg_temp.uid(97)) RETURNING id INTO other;
  -- No Discord id: never DMed.
  INSERT INTO public.mentor_profiles (user_id, full_name, email, is_approved)
  VALUES (gen_random_uuid(), 'Silent Mentor', 'silent.mentor@example.invalid', true) RETURNING id INTO silent;

  INSERT INTO public.mentor_bookings (mentor_id, elemental_team_id, slot_datetime, duration_minutes, status, notes)
  VALUES (mentor, team_id, now() + interval '3 hours', 30, 'pending', 'pitch feedback') RETURNING id INTO b_ask;
  INSERT INTO public.mentor_bookings (mentor_id, elemental_team_id, slot_datetime, duration_minutes, status, discord_room)
  VALUES (mentor, team_id, now() + interval '4 minutes', 30, 'confirmed', 2) RETURNING id INTO b_brief;
  INSERT INTO public.mentor_bookings (mentor_id, elemental_team_id, slot_datetime, duration_minutes, status)
  VALUES (mentor, team_id, now() + interval '20 minutes', 30, 'confirmed') RETURNING id INTO b_far;
  INSERT INTO public.mentor_bookings (mentor_id, elemental_team_id, slot_datetime, duration_minutes, status)
  VALUES (mentor, team_id, now() - interval '10 minutes', 30, 'confirmed') RETURNING id INTO b_past;
  INSERT INTO public.mentor_bookings (mentor_id, elemental_team_id, slot_datetime, duration_minutes, status)
  VALUES (mentor, team_id, now() - interval '1 hour', 30, 'pending') RETURNING id INTO b_early;
  INSERT INTO public.mentor_bookings (mentor_id, elemental_team_id, slot_datetime, duration_minutes, status)
  VALUES (silent, team_id, now() + interval '2 hours', 30, 'pending') RETURNING id INTO b_silent;

  -- Due: the ask (pending, to come) and the brief (accepted, within 5 minutes). Not the far, past or silent ones.
  SELECT count(*) INTO n FROM public.elemental_bot_mentor_dm_due(pg_temp.g_real());
  ASSERT n = 2, 'two due, got ' || n;
  ASSERT EXISTS (SELECT 1 FROM public.elemental_bot_mentor_dm_due(pg_temp.g_real()) d
                 WHERE d.kind = 'ask' AND d.booking_id = b_ask AND d.mentor_discord_id = mentor_disc
                   AND d.notes = 'pitch feedback' AND d.project_name = 'Mentor DM Lab'
                   AND jsonb_array_length(d.member_ids) = 3), 'ask row';
  ASSERT EXISTS (SELECT 1 FROM public.elemental_bot_mentor_dm_due(pg_temp.g_real()) d
                 WHERE d.kind = 'brief' AND d.booking_id = b_brief AND d.room = 2), 'brief row';

  -- Claimed once: gone from due.
  ASSERT public.elemental_bot_post_claim(pg_temp.g_real(), 'mentor_dm_ask', b_ask::text, NULL), 'claim ask';
  ASSERT NOT public.elemental_bot_post_claim(pg_temp.g_real(), 'mentor_dm_ask', b_ask::text, NULL), 'claim once';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_mentor_dm_due(pg_temp.g_real()) d WHERE d.booking_id = b_ask), 'claimed ask not due';

  -- A mentor id that is a student's in this edition is never DMed.
  UPDATE public.mentor_profiles SET discord_user_id = pg_temp.uid(72) WHERE id = mentor;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_mentor_dm_due(pg_temp.g_real())), 'never a student id';
  UPDATE public.mentor_profiles SET discord_user_id = mentor_disc WHERE id = mentor;

  -- Answers: wrong clicker, past, then yes, then a second click.
  r := public.elemental_bot_mentor_answer(pg_temp.g_real(), pg_temp.uid(97), b_ask, 'yes');
  ASSERT r ->> 'result' = 'not_yours', 'other mentor: ' || r::text;
  r := public.elemental_bot_mentor_answer(pg_temp.g_real(), pg_temp.uid(71), b_ask, 'yes');
  ASSERT r ->> 'result' = 'not_yours', 'student: ' || r::text;
  r := public.elemental_bot_mentor_answer(pg_temp.g_real(), mentor_disc, b_early, 'yes');
  ASSERT r ->> 'result' = 'past', 'past: ' || r::text;
  r := public.elemental_bot_mentor_answer(pg_temp.g_real(), mentor_disc, gen_random_uuid(), 'yes');
  ASSERT r ->> 'result' = 'not_found', 'not found: ' || r::text;
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_mentor_answer(%L, %L, %L, %L)',
    pg_temp.g_real(), mentor_disc, b_ask, 'maybe'), 'bad_answer');

  r := public.elemental_bot_mentor_answer(pg_temp.g_real(), mentor_disc, b_ask, 'yes');
  ASSERT r ->> 'result' = 'confirmed' AND (r ->> 'room')::integer = 1, 'accepted with room 1: ' || r::text;
  ASSERT (SELECT status::text FROM public.mentor_bookings WHERE id = b_ask) = 'confirmed', 'stored confirmed';
  r := public.elemental_bot_mentor_answer(pg_temp.g_real(), mentor_disc, b_ask, 'no');
  ASSERT r ->> 'result' = 'already_confirmed', 'second click: ' || r::text;
  ASSERT EXISTS (SELECT 1 FROM public.elemental_audit WHERE action = 'mentor_answer' AND target = b_ask::text), 'audited';

  -- An overlapping talk accepted later gets room 2 (created later).
  INSERT INTO public.mentor_bookings (mentor_id, elemental_team_id, slot_datetime, duration_minutes, status, created_at)
  VALUES (other, team_id, now() + interval '3 hours 10 minutes', 30, 'pending', now() + interval '1 second') RETURNING id INTO b_far;
  r := public.elemental_bot_mentor_answer(pg_temp.g_real(), pg_temp.uid(97), b_far, 'yes');
  ASSERT r ->> 'result' = 'confirmed' AND (r ->> 'room')::integer = 2, 'overlap room 2: ' || r::text;

  -- Decline: cancelled, no room, no reason.
  r := public.elemental_bot_mentor_answer(pg_temp.g_real(), pg_temp.uid(98), b_silent, 'no');
  ASSERT r ->> 'result' = 'not_yours', 'silent mentor has no Discord id: ' || r::text;
  INSERT INTO public.mentor_bookings (mentor_id, elemental_team_id, slot_datetime, duration_minutes, status)
  VALUES (mentor, team_id, now() + interval '5 hours', 30, 'pending') RETURNING id INTO b_ask;
  r := public.elemental_bot_mentor_answer(pg_temp.g_real(), mentor_disc, b_ask, 'no');
  ASSERT r ->> 'result' = 'cancelled', 'declined: ' || r::text;
  ASSERT (SELECT discord_room IS NULL AND cancellation_reason IS NULL FROM public.mentor_bookings WHERE id = b_ask), 'declined clean';

  -- The bot role may call both; students' roles may not.
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_mentor_dm_due(text)', 'EXECUTE'), 'bot due';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_mentor_answer(text, text, uuid, text)', 'EXECUTE'), 'bot answer';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_mentor_answer(text, text, uuid, text)', 'EXECUTE'), 'anon cannot';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_mentor_dm_due(text)', 'EXECUTE'), 'authenticated cannot';
END;
$$;
