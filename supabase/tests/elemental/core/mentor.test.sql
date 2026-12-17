-- Elemental mentor door (20261201233000): open slots on 6 to 9 Dec, the
-- team's element owners first, bookings for the team, the booking limits,
-- the team channel updates, the nudge list, the totals and the web door.
-- The booking rules run with a fixed clock (Sat 5 Dec), so this file stays
-- true after the event. Every id, name and email here is made up.
\ir helpers.psql
SELECT pg_temp.setup();

CREATE TEMP TABLE ids (name text PRIMARY KEY, id uuid);

-- A mentor profile; in the edition's mentor list when p_listed.
CREATE FUNCTION pg_temp.mentor(p_name text, p_approved boolean, p_listed boolean, p_element text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  v uuid;
BEGIN
  INSERT INTO public.mentor_profiles (user_id, full_name, email, is_approved)
  VALUES (gen_random_uuid(), p_name, lower(replace(p_name, ' ', '.')) || '@example.invalid', p_approved)
  RETURNING id INTO v;
  IF p_listed THEN
    INSERT INTO public.elemental_mentors (edition, mentor_id, element) VALUES ('elemental-2026', v, p_element);
  END IF;
  INSERT INTO ids VALUES (p_name, v);
  RETURN v;
END;
$$;
-- A weekly half hour (day_of_week 0 = Monday, Bangkok wall clock).
CREATE FUNCTION pg_temp.hours(p_mentor uuid, p_dow integer, p_hour integer, p_minute integer) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.mentor_availability (mentor_id, day_of_week, hour, minute) VALUES (p_mentor, p_dow, p_hour, p_minute);
$$;
CREATE FUNCTION pg_temp.id(p_name text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM ids WHERE name = p_name $$;
CREATE FUNCTION pg_temp.t(p_name text) RETURNS public.elemental_teams LANGUAGE sql AS $$
  SELECT * FROM public.elemental_teams WHERE id = pg_temp.id(p_name);
$$;
-- Bangkok wall clock to an instant.
CREATE FUNCTION pg_temp.bkk(p text) RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $$
  SELECT (p::timestamp) AT TIME ZONE 'Asia/Bangkok';
$$;
CREATE FUNCTION pg_temp.now0() RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $$ SELECT pg_temp.bkk('2026-12-05 09:00') $$;
CREATE FUNCTION pg_temp.book(p_team text, p_mentor text, p_slot text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT public.elemental__mentor_book(pg_temp.t(p_team), pg_temp.id(p_mentor), pg_temp.bkk(p_slot), NULL, 'test', pg_temp.now0());
$$;

-- Two live teams with channels: fire (people 1-2) and water (people 3-4).
DO $$
DECLARE
  v jsonb;
BEGIN
  v := pg_temp.team('Fire Project', 'fire', 1, 2);
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), (v ->> 'team_id')::uuid, pg_temp.chan(1));
  INSERT INTO ids VALUES ('fire', (v ->> 'team_id')::uuid);
  v := pg_temp.team('Water Project', 'water', 3, 4);
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), (v ->> 'team_id')::uuid, pg_temp.chan(2));
  INSERT INTO ids VALUES ('water', (v ->> 'team_id')::uuid);

  -- Fire's owner: Mon 7 Dec 14:00 and 14:30. A plain mentor: Tue 8 Dec 10:00.
  -- A water owner: Mon 7 Dec 14:30 and Wed 9 Dec 09:00.
  PERFORM pg_temp.hours(pg_temp.mentor('Fire Owner', true, true, 'fire'), 0, 14, 0);
  PERFORM pg_temp.hours(pg_temp.id('Fire Owner'), 0, 14, 30);
  PERFORM pg_temp.hours(pg_temp.mentor('Plain Mentor', true, true), 1, 10, 0);
  PERFORM pg_temp.hours(pg_temp.mentor('Water Owner', true, true, 'water'), 0, 14, 30);
  PERFORM pg_temp.hours(pg_temp.id('Water Owner'), 2, 9, 0);
  -- Not shown: a self-registered mentor not approved yet, a first-edition
  -- mentor with old weekly hours who is not on the Elemental list, and a
  -- mentor who stopped taking bookings.
  PERFORM pg_temp.hours(pg_temp.mentor('Waiting Mentor', false, true), 0, 15, 0);
  PERFORM pg_temp.hours(pg_temp.mentor('Old Mentor', true, false), 0, 16, 0);
  PERFORM pg_temp.hours(pg_temp.mentor('Paused Mentor', true, true), 0, 17, 0);
  UPDATE public.mentor_profiles SET is_accepting_bookings = false WHERE id = pg_temp.id('Paused Mentor');
END $$;

-- Slots: only 6 to 9 Dec, only listed, approved and open mentors, owners of the team's element first.
DO $$
DECLARE
  d jsonb := public.elemental__mentor_door(pg_temp.t('fire'), pg_temp.now0());
  s jsonb := d -> 'slots';
BEGIN
  ASSERT jsonb_array_length(s) = 5, format('five open slots, got %s', s);
  ASSERT (s -> 0 ->> 'mentor_id')::uuid = pg_temp.id('Fire Owner') AND (s -> 0 ->> 'owner')::boolean, 'fire owner first';
  ASSERT (s -> 0 ->> 'slot')::timestamptz = pg_temp.bkk('2026-12-07 14:00'), 'Mon 7 Dec 14:00 Bangkok';
  ASSERT (s -> 1 ->> 'slot')::timestamptz = pg_temp.bkk('2026-12-07 14:30'), 'then 14:30';
  ASSERT NOT (s -> 2 ->> 'owner')::boolean, 'then the others';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(s) e
                     WHERE (e ->> 'mentor_id')::uuid IN (pg_temp.id('Waiting Mentor'), pg_temp.id('Old Mentor'), pg_temp.id('Paused Mentor'))),
    'unapproved, unlisted and paused mentors are not shown';
  ASSERT jsonb_array_length(d -> 'mentors') = 3, 'three mentors with slots';
  ASSERT (d ->> 'confirmed')::integer = 0 AND (d ->> 'can_book')::boolean, 'nothing booked yet';
  ASSERT (d -> 'team' ->> 'element') = 'fire', 'the team';
  -- For the water team the water owner comes first.
  d := public.elemental__mentor_door(pg_temp.t('water'), pg_temp.now0());
  ASSERT (d -> 'slots' -> 0 ->> 'mentor_id')::uuid = pg_temp.id('Water Owner'), 'water owner first for water';
  -- Less than 30 minutes ahead is not offered.
  d := public.elemental__mentor_door(pg_temp.t('fire'), pg_temp.bkk('2026-12-07 13:45'));
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(d -> 'slots') e
                     WHERE (e ->> 'slot')::timestamptz = pg_temp.bkk('2026-12-07 14:00')), 'too soon to book';
END $$;

-- Booking rules.
DO $$
DECLARE
  r jsonb;
BEGIN
  r := pg_temp.book('fire', 'Fire Owner', '2026-12-07 14:00');
  ASSERT r ->> 'status' = 'pending' AND NOT (r ->> 'already')::boolean, 'booked, waiting for the mentor';
  ASSERT (SELECT elemental_team_id FROM public.mentor_bookings WHERE id = (r ->> 'booking_id')::uuid) = pg_temp.id('fire'),
    'the booking is the team''s';
  ASSERT (SELECT student_id IS NULL AND team_id IS NULL FROM public.mentor_bookings WHERE id = (r ->> 'booking_id')::uuid),
    'no student on it';
  INSERT INTO ids VALUES ('b_fire_owner', (r ->> 'booking_id')::uuid);
  ASSERT (pg_temp.book('fire', 'Fire Owner', '2026-12-07 14:00') ->> 'already')::boolean, 'a repeat returns it';
  ASSERT (SELECT count(*) FROM public.mentor_bookings) = 1, 'still one booking';

  PERFORM pg_temp.expect_error($q$SELECT pg_temp.book('water', 'Fire Owner', '2026-12-07 14:00')$q$, 'slot_taken');
  PERFORM pg_temp.expect_error($q$SELECT pg_temp.book('fire', 'Fire Owner', '2026-12-07 14:30')$q$, 'mentor_limit');
  PERFORM pg_temp.expect_error($q$SELECT pg_temp.book('fire', 'Old Mentor', '2026-12-07 16:00')$q$, 'slot_taken');
  PERFORM pg_temp.expect_error($q$SELECT pg_temp.book('fire', 'Plain Mentor', '2026-12-08 10:30')$q$, 'slot_taken');

  -- One talk at a time (20261206040000): a second booking is refused while the first is still coming.
  PERFORM pg_temp.expect_error($q$SELECT pg_temp.book('fire', 'Plain Mentor', '2026-12-08 10:00')$q$, 'team_limit');
  -- A team that booked two before the limit dropped to one keeps both: put the second in directly.
  WITH b AS (
    INSERT INTO public.mentor_bookings (mentor_id, student_id, team_id, elemental_team_id, slot_datetime, duration_minutes, status, notes)
    VALUES (pg_temp.id('Plain Mentor'), NULL, NULL, pg_temp.id('fire'), pg_temp.bkk('2026-12-08 10:00'), 30, 'pending', NULL)
    RETURNING id
  )
  INSERT INTO ids SELECT 'b_fire_plain', id FROM b;
  PERFORM pg_temp.expect_error($q$SELECT pg_temp.book('fire', 'Water Owner', '2026-12-09 09:00')$q$, 'team_limit');

  INSERT INTO ids VALUES ('b_water', (pg_temp.book('water', 'Fire Owner', '2026-12-07 14:30') ->> 'booking_id')::uuid);
  -- With one talk at a time, a team with a talk coming meets team_limit before team_busy.
  PERFORM pg_temp.expect_error($q$SELECT pg_temp.book('water', 'Water Owner', '2026-12-07 14:30')$q$, 'team_limit');
END $$;

-- The door after booking: the team's talks, and nothing more to book.
DO $$
DECLARE
  d jsonb := public.elemental__mentor_door(pg_temp.t('fire'), pg_temp.now0());
BEGIN
  ASSERT (d ->> 'pending')::integer = 2 AND NOT (d ->> 'can_book')::boolean, 'two pending, over the limit of one';
  ASSERT (d ->> 'open_limit')::integer = 1, 'one talk at a time';
  ASSERT jsonb_array_length(d -> 'bookings') = 2, 'both listed';
  ASSERT d -> 'bookings' -> 0 ->> 'mentor_name' = 'Fire Owner', 'soonest first, with the mentor''s name';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(d -> 'slots') e
                     WHERE (e ->> 'mentor_id')::uuid IN (pg_temp.id('Fire Owner'), pg_temp.id('Plain Mentor'))),
    'mentors the team already has a talk with are not offered';
  -- One talk over, one still coming: the place is still taken.
  d := public.elemental__mentor_door(pg_temp.t('fire'), pg_temp.bkk('2026-12-07 14:31'));
  ASSERT NOT (d ->> 'can_book')::boolean, 'a talk still coming keeps the place';
  -- Once every talk is over, the team may book again.
  d := public.elemental__mentor_door(pg_temp.t('fire'), pg_temp.bkk('2026-12-08 10:31'));
  ASSERT (d ->> 'can_book')::boolean, 'no talk coming frees the place';
END $$;

-- Team channel updates: accepted, declined, the 1-hour reminder, each once.
DO $$
DECLARE
  n integer;
BEGIN
  UPDATE public.mentor_bookings SET status = 'confirmed', discord_room = 1 WHERE id = pg_temp.id('b_fire_owner');
  UPDATE public.mentor_bookings SET status = 'cancelled' WHERE id = pg_temp.id('b_water');

  SELECT count(*) INTO n FROM public.elemental__mentor_updates('elemental-2026', pg_temp.now0());
  ASSERT n = 2, format('yes and no before the day, got %s', n);
  ASSERT EXISTS (SELECT 1 FROM public.elemental__mentor_updates('elemental-2026', pg_temp.now0()) u
                 WHERE u.kind = 'yes' AND u.booking_id = pg_temp.id('b_fire_owner') AND u.channel_id = pg_temp.chan(1)
                   AND u.room = 1 AND u.mentor_name = 'Fire Owner'), 'accepted, in the fire channel';
  ASSERT EXISTS (SELECT 1 FROM public.elemental__mentor_updates('elemental-2026', pg_temp.now0()) u
                 WHERE u.kind = 'no' AND u.channel_id = pg_temp.chan(2)), 'declined, in the water channel';
  ASSERT EXISTS (SELECT 1 FROM public.elemental__mentor_updates('elemental-2026', pg_temp.bkk('2026-12-07 13:05')) u
                 WHERE u.kind = 'remind' AND u.booking_id = pg_temp.id('b_fire_owner')), 'reminder within the hour';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental__mentor_updates('elemental-2026', pg_temp.bkk('2026-12-07 12:55')) u
                     WHERE u.kind = 'remind'), 'not earlier than an hour';

  -- Sent once: a claimed or sent post is not listed again; a failed one is.
  PERFORM public.elemental_bot_post_claim(pg_temp.g_real(), 'mentor_yes', pg_temp.id('b_fire_owner')::text, NULL);
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental__mentor_updates('elemental-2026', pg_temp.now0()) u WHERE u.kind = 'yes'),
    'claimed: not listed';
  PERFORM public.elemental_bot_post_mark(pg_temp.g_real(), 'mentor_yes', pg_temp.id('b_fire_owner')::text, 'failed', NULL);
  ASSERT EXISTS (SELECT 1 FROM public.elemental__mentor_updates('elemental-2026', pg_temp.now0()) u WHERE u.kind = 'yes'),
    'failed: listed again';
  -- The bot's wrapper answers for its guild.
  PERFORM * FROM public.elemental_bot_mentor_updates(pg_temp.g_real());
  -- A cancelled booking frees the slot.
  ASSERT EXISTS (SELECT 1 FROM public.elemental__mentor_open_slots('elemental-2026', pg_temp.now0()) s
                 WHERE s.mentor_id = pg_temp.id('Fire Owner') AND s.slot = pg_temp.bkk('2026-12-07 14:30')), 'slot open again';
END $$;

-- Nudge list and staff totals.
DO $$
DECLARE
  t jsonb := public.elemental_bot_mentor_totals(pg_temp.g_real());
BEGIN
  ASSERT (SELECT count(*) FROM public.elemental_bot_mentor_nudge_targets(pg_temp.g_real())) = 2, 'both teams have under 2';
  ASSERT (SELECT n.confirmed FROM public.elemental_bot_mentor_nudge_targets(pg_temp.g_real()) n WHERE n.team_id = pg_temp.id('fire')) = 1,
    'fire has one accepted talk';
  ASSERT (t ->> 'teams')::integer = 2 AND (t ->> 'confirmed')::integer = 1 AND (t ->> 'pending')::integer = 1
    AND (t ->> 'cancelled')::integer = 1, format('totals %s', t);
  ASSERT (t ->> 'zero')::integer = 1 AND (t ->> 'one')::integer = 1 AND (t ->> 'two_plus')::integer = 0, 'by talks';
  ASSERT (t ->> 'mentors')::integer = 4, 'approved listed mentors (paused counts, waiting does not)';

  UPDATE public.mentor_bookings SET status = 'confirmed' WHERE id = pg_temp.id('b_fire_plain');
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_mentor_nudge_targets(pg_temp.g_real()) n WHERE n.team_id = pg_temp.id('fire')),
    'two accepted: no nudge';
  ASSERT (public.elemental_bot_mentor_totals(pg_temp.g_real()) ->> 'two_plus')::integer = 1, 'one team with two';
END $$;

-- The bot door: team members in their own channel only.
DO $$
BEGIN
  ASSERT public.elemental_bot_mentor_door(pg_temp.g_real(), pg_temp.chan(1), pg_temp.uid(1)) -> 'team' ->> 'element' = 'fire',
    'a member sees their team''s door';
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_mentor_door(%L, %L, %L)', pg_temp.g_real(), pg_temp.chan(1), pg_temp.uid(3)),
    'not_team_member');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_mentor_door(%L, %L, %L)', pg_temp.g_real(), pg_temp.chan(99), pg_temp.uid(1)),
    'not_team_channel');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_mentor_book(%L, %L, %L, %L, %L)', pg_temp.g_real(), pg_temp.chan(1),
    pg_temp.uid(3), pg_temp.id('Water Owner'), pg_temp.bkk('2026-12-09 09:00')), 'not_team_member');
END $$;

-- The web door: a signed-in account's paid sign-up, through its island member.
DO $$
DECLARE
  v_user uuid := gen_random_uuid();
  v_reg uuid;
  d jsonb;
BEGIN
  INSERT INTO auth.users (id) VALUES (v_user);
  SELECT rm.registration_id INTO v_reg
  FROM public.elemental_members m JOIN public.hackathon_event_registration_members rm ON rm.id = m.registration_member_id
  WHERE m.edition = 'elemental-2026' AND m.discord_user_id = pg_temp.uid(3);
  UPDATE public.hackathon_event_registrations SET user_id = v_user WHERE id = v_reg;

  d := public.elemental_web_mentor_door(v_user);
  ASSERT d ->> 'state' = 'ok' AND d -> 'team' ->> 'element' = 'water', format('the water team, got %s', d ->> 'state');
  ASSERT d::text NOT LIKE '%' || pg_temp.uid(3) || '%', 'no Discord id reaches the web';

  ASSERT public.elemental_web_mentor_door(gen_random_uuid()) ->> 'state' = 'no_signup', 'no sign-up';
  UPDATE public.hackathon_event_registrations SET status = 'pending' WHERE id = v_reg;
  ASSERT public.elemental_web_mentor_door(v_user) ->> 'state' = 'not_paid', 'not paid';
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_web_mentor_book(%L, %L, %L)', v_user, pg_temp.id('Water Owner'),
    pg_temp.bkk('2026-12-09 09:00')), 'no_team');
END $$;

-- Mentor notifications: claimed once per booking and kind.
DO $$
BEGIN
  -- Only while the talks are still ahead (the claim reads the real clock).
  IF now() < pg_temp.bkk('2026-12-07 13:00') THEN
    ASSERT (SELECT count(*) FROM public.elemental_web_mentor_notify_claim('mentor_invite', 20, pg_temp.id('b_fire_owner'))) = 1,
      'claimed';
    ASSERT (SELECT count(*) FROM public.elemental_web_mentor_notify_claim('mentor_invite', 20, pg_temp.id('b_fire_owner'))) = 0,
      'not twice';
    ASSERT public.elemental_web_mentor_notify_mark('mentor_invite', pg_temp.id('b_fire_owner'), true), 'marked sent';
    ASSERT (SELECT count(*) FROM public.elemental_web_mentor_notify_claim('mentor_invite', 20, pg_temp.id('b_water'))) = 0,
      'a cancelled talk gets no invite';
  END IF;
  PERFORM pg_temp.expect_error($q$SELECT * FROM public.elemental_web_mentor_notify_claim('mentor_party')$q$, 'bad_kind');
END $$;

-- Access: the bot runs its functions only; the web functions and the table are server-only.
DO $$
BEGIN
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_mentor_door(text, text, text)', 'EXECUTE'), 'bot: door';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_mentor_book(text, text, text, uuid, timestamptz)', 'EXECUTE'), 'bot: book';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental_web_mentor_door(uuid)', 'EXECUTE'), 'bot: no web door';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_web_mentor_book(uuid, uuid, timestamptz)', 'EXECUTE'), 'anon: no web book';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_web_mentor_door(uuid)', 'EXECUTE'), 'authenticated: no web door';
  ASSERT NOT has_function_privilege('service_role',
    'public.elemental__mentor_book(public.elemental_teams, uuid, timestamptz, text, text, timestamptz)', 'EXECUTE'), 'helpers: no one';
  ASSERT has_function_privilege('service_role', 'public.elemental_web_mentor_notify_claim(text, integer, uuid)', 'EXECUTE'), 'web: claim';
  ASSERT NOT has_table_privilege('anon', 'public.elemental_mentors', 'SELECT'), 'anon: no mentor list';
  ASSERT NOT has_table_privilege('elemental_bot', 'public.elemental_mentors', 'SELECT'), 'bot: no table';
  -- 20261201200200_mentor_profiles_server_only_writes.sql still holds: the door re-grants nothing.
  ASSERT NOT has_table_privilege('authenticated', 'public.mentor_profiles', 'UPDATE'), 'mentor_profiles: no client writes';
  ASSERT NOT has_column_privilege('anon', 'public.mentor_profiles', 'email', 'SELECT'), 'mentor_profiles: card columns only';
END $$;
