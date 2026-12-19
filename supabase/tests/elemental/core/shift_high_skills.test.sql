-- SHIFT High skill tree from Discord (20261219130000_elemental_shift_high_skills_bot.sql). Made-up ids only.
-- The tables come from 20261219120000_shift_high_skills.sql, which is not an *elemental* file, so it is applied here.
\ir helpers.psql
\ir ../../../migrations/20261219120000_shift_high_skills.sql
SELECT pg_temp.setup();

DO $$
DECLARE
  g text := pg_temp.g_real();
  mentor_d text := pg_temp.uid(81);
  student_d text := pg_temp.uid(82);
  other_d text := pg_temp.uid(83);
  stranger_d text := pg_temp.uid(84);
  mentor uuid := gen_random_uuid();
  student uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  r jsonb;
BEGIN
  INSERT INTO auth.users (id) VALUES (mentor), (student), (other);
  INSERT INTO auth.identities (provider, provider_id, user_id)
  VALUES ('discord', mentor_d, mentor), ('discord', student_d, student), ('discord', other_d, other);
  INSERT INTO public.user_roles (user_id, role) VALUES (mentor, 'TA'), (student, 'student');

  -- Not linked: nothing but the flags.
  r := public.elemental_bot_shift_high_view(g, stranger_d, stranger_d);
  ASSERT r = jsonb_build_object('linked', false, 'mentor', false, 'target_linked', null, 'station', null, 'levels', '{}'::jsonb),
    'stranger: ' || r::text;

  -- A student sees themselves, never someone else.
  r := public.elemental_bot_shift_high_view(g, student_d, student_d);
  ASSERT (r ->> 'linked')::boolean AND NOT (r ->> 'mentor')::boolean AND (r ->> 'target_linked')::boolean, 'self: ' || r::text;
  r := public.elemental_bot_shift_high_view(g, student_d, other_d);
  ASSERT r -> 'target_linked' = 'null'::jsonb AND r -> 'levels' = '{}'::jsonb, 'student asking about another: ' || r::text;

  -- Mentors only grant, with evidence, to linked students.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_shift_high_grant(%L, %L, %L, %L, 1, %L)', g, student_d, other_d, 'mom-test', 'saw it'), 'not_mentor');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_shift_high_grant(%L, %L, %L, %L, 1, %L)', g, stranger_d, student_d, 'mom-test', 'saw it'), 'not_linked');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_shift_high_grant(%L, %L, %L, %L, 1, %L)', g, mentor_d, stranger_d, 'mom-test', 'saw it'), 'student_not_linked');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_shift_high_grant(%L, %L, %L, %L, 1, %L)', g, mentor_d, student_d, 'mom-test', '   '), 'bad_input');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_shift_high_grant(%L, %L, %L, %L, 7, %L)', g, mentor_d, student_d, 'mom-test', 'saw it'), 'bad_input');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_shift_high_grant(%L, %L, %L, %L, 1, %L)', g, mentor_d, student_d, 'Bad Id!', 'saw it'), 'bad_input');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_shift_high_grant(%L, %L, %L, %L, 1, %L)', '800000000000000077', mentor_d, student_d, 'mom-test', 'saw it'), 'unknown_guild');

  r := public.elemental_bot_shift_high_grant(g, mentor_d, student_d, 'mom-test', 1, '  talked to   5 users ');
  ASSERT r = jsonb_build_object('granted', true), 'first grant: ' || r::text;
  ASSERT (SELECT evidence FROM public.shift_high_skill_grants WHERE user_id = student AND skill_id = 'mom-test') = 'talked to 5 users',
    'evidence is trimmed';
  ASSERT (SELECT granted_by FROM public.shift_high_skill_grants WHERE user_id = student AND skill_id = 'mom-test') = mentor,
    'granted_by is the mentor';
  -- Pressing twice is safe.
  r := public.elemental_bot_shift_high_grant(g, mentor_d, student_d, 'mom-test', 1, 'again');
  ASSERT r = jsonb_build_object('granted', false), 'repeat: ' || r::text;
  ASSERT (SELECT count(*) FROM public.shift_high_skill_grants WHERE user_id = student) = 1, 'one grant';

  PERFORM public.elemental_bot_shift_high_grant(g, mentor_d, student_d, 'mom-test', 2, 'more');
  INSERT INTO public.shift_high_map_positions (user_id, station) VALUES (student, 3);

  -- The student sees the highest level and the station; so does the mentor.
  r := public.elemental_bot_shift_high_view(g, student_d, student_d);
  ASSERT r -> 'levels' = '{"mom-test": 2}'::jsonb AND (r ->> 'station')::integer = 3, 'student view: ' || r::text;
  r := public.elemental_bot_shift_high_view(g, mentor_d, student_d);
  ASSERT (r ->> 'mentor')::boolean AND r -> 'levels' = '{"mom-test": 2}'::jsonb, 'mentor view: ' || r::text;
  r := public.elemental_bot_shift_high_view(g, mentor_d, stranger_d);
  ASSERT r -> 'target_linked' = 'false'::jsonb, 'mentor asking about a stranger: ' || r::text;

  -- Revoked grants don't count.
  UPDATE public.shift_high_skill_grants SET revoked_at = now() WHERE user_id = student AND level = 2;
  r := public.elemental_bot_shift_high_view(g, student_d, student_d);
  ASSERT r -> 'levels' = '{"mom-test": 1}'::jsonb, 'after revoke: ' || r::text;

  -- Never a name, email or evidence in the answer.
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_object_keys(r) k WHERE k ~* 'name|email|evidence|user_id'), 'view leaks: ' || r::text;

  -- The bot may call the two functions; nobody may call the helpers; students' roles may call nothing.
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_shift_high_view(text, text, text)', 'EXECUTE'), 'bot view';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_shift_high_grant(text, text, text, text, integer, text)', 'EXECUTE'), 'bot grant';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_shift_high_grant(text, text, text, text, integer, text)', 'EXECUTE'), 'authenticated grant';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_shift_high_view(text, text, text)', 'EXECUTE'), 'anon view';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental__discord_user(text)', 'EXECUTE'), 'helper is private';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental__shift_high_mentor(uuid)', 'EXECUTE'), 'helper is private';
END;
$$;
