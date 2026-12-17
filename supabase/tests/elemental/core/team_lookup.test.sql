-- Elemental staff lookup "ทีมของคนนี้" (20261209010000_elemental_team_lookup.sql). Made-up ids only.
\ir helpers.psql
SELECT pg_temp.setup();

DO $$
DECLARE
  t jsonb := pg_temp.team('Lookup Lab', 'water', 61, 63);
  team_id uuid := (t ->> 'team_id')::uuid;
  mentor uuid;
  r jsonb;
BEGIN
  -- Not claimed.
  r := public.elemental_bot_team_lookup(pg_temp.g_real(), pg_temp.staff(), pg_temp.uid(69));
  ASSERT r = jsonb_build_object('claimed', false), 'not claimed: ' || r::text;

  -- Claimed, no team.
  PERFORM pg_temp.claimed(64);
  r := public.elemental_bot_team_lookup(pg_temp.g_real(), pg_temp.staff(), pg_temp.uid(64));
  ASSERT (r ->> 'claimed')::boolean AND r -> 'team' = 'null'::jsonb, 'no team: ' || r::text;

  -- On a team: the team, its members, nothing booked or logged yet.
  r := public.elemental_bot_team_lookup(pg_temp.g_real(), pg_temp.staff(), pg_temp.uid(62));
  ASSERT r -> 'team' ->> 'element' = 'water', 'element: ' || r::text;
  ASSERT r -> 'team' ->> 'project_name' = 'Lookup Lab', 'project: ' || r::text;
  ASSERT jsonb_array_length(r -> 'team' -> 'member_ids') = 3, 'members: ' || r::text;
  ASSERT (r -> 'team' -> 'member_ids') ? pg_temp.uid(61), 'member ids are Discord ids';
  ASSERT (r -> 'mentor' ->> 'accepted')::integer = 0 AND r -> 'mentor' -> 'next' = 'null'::jsonb, 'no talks: ' || r::text;
  ASSERT (r ->> 'testers')::integer = 0, 'no testers: ' || r::text;
  ASSERT r -> 'board_edited_at' = 'null'::jsonb AND r -> 'handin_at' = 'null'::jsonb, 'no board, no hand-in: ' || r::text;

  -- One accepted talk to come, one past: accepted counts both, next is the one to come.
  INSERT INTO public.mentor_profiles (user_id, full_name, email, is_approved)
  VALUES (gen_random_uuid(), 'Lookup Mentor', 'lookup.mentor@example.invalid', true) RETURNING id INTO mentor;
  INSERT INTO public.mentor_bookings (mentor_id, elemental_team_id, slot_datetime, duration_minutes, status, discord_room)
  VALUES (mentor, team_id, now() + interval '2 hours', 30, 'confirmed', 3),
         (mentor, team_id, now() - interval '1 day', 30, 'confirmed', 1);
  r := public.elemental_bot_team_lookup(pg_temp.g_real(), pg_temp.staff(), pg_temp.uid(62));
  ASSERT (r -> 'mentor' ->> 'accepted')::integer = 2, 'accepted: ' || r::text;
  ASSERT r -> 'mentor' -> 'next' ->> 'mentor_name' = 'Lookup Mentor'
     AND (r -> 'mentor' -> 'next' ->> 'room')::integer = 3
     AND r -> 'mentor' -> 'next' ->> 'status' = 'confirmed', 'next talk: ' || r::text;

  -- Never a student's name, school, contact or registration id.
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_object_keys(r) k WHERE k ~* 'registration|school|phone|parent|email|line|age'),
    'lookup leaks: ' || r::text;
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_object_keys(r -> 'team') k WHERE k ~* 'registration|school|phone|parent|email|name$'
                     AND k <> 'project_name'), 'team leaks: ' || r::text;

  -- Audited: actor and target, no detail.
  ASSERT EXISTS (SELECT 1 FROM public.elemental_audit
                 WHERE action = 'team_lookup' AND actor = pg_temp.staff() AND target = pg_temp.uid(62) AND detail = '{}'::jsonb),
    'lookup audited';

  -- The bot role may call it; students' roles may not.
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_team_lookup(text, text, text)', 'EXECUTE'), 'bot can call';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_team_lookup(text, text, text)', 'EXECUTE'), 'anon cannot';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_team_lookup(text, text, text)', 'EXECUTE'), 'authenticated cannot';
END;
$$;

SELECT 'team_lookup ok';
