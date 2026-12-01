-- Elemental hackathon (Dec 2026): the mentor door (HAC-104).
--
-- Goal: every team talks to a mentor at least twice between Sun 6 and Wed
-- 9 Dec. A team books a problem owner's or an approved mentor's open time
-- from its own Discord channel (/mentor) or from the web
-- (/hackathon/elemental/mentors). The booking belongs to the TEAM, never to
-- one student, and the talk happens in a group room on Discord with the whole
-- team: never a DM, never 1:1 between an adult and a student.
--
-- What this adds:
--   * mentor_bookings.elemental_team_id: the island team a booking is for.
--     mentor_bookings.team_id points at the first edition's hackathon_teams,
--     which Elemental teams are not in, so it stays NULL for these bookings.
--   * elemental_mentors: which mentor profiles take part in an edition, and
--     the element of the problem they own (NULL for a mentor with no problem).
--     The owner page writes it when an owner saves mentor times
--     (lib/hackathon/elemental/owner-mentor-store.ts); a self-registered
--     mentor still shows to students only once an admin approves the profile
--     (mentor_profiles.is_approved). Mentor profiles from the first edition
--     are NOT in it, so their old weekly hours never show up for 6 to 9 Dec.
--   * Slots: each Elemental mentor's weekly rows (mentor_availability,
--     day_of_week 0 = Monday, Bangkok wall clock) on the four mentor days
--     only (elemental__mentor_days, = MENTOR_DATES in
--     lib/hackathon/elemental/owner-mentor.ts), 30-minute starts at least 30
--     minutes ahead, one team per mentor per half hour.
--   * Booking rules (elemental__mentor_book): a team holds at most 2 talks
--     that haven't ended yet, at most 1 of them with the same mentor, never
--     two at the same time. A new booking is 'pending' until the mentor
--     accepts it on their page, as every booking already is.
--   * elemental_bot_mentor_*: the bot's /mentor door, booking, the team
--     channel updates (accepted, declined, the 1-hour reminder), the
--     7 and 8 Dec nudge list and the staff totals.
--   * elemental_web_mentor_*: the same door and booking for a signed-in paid
--     student (their PassionSeed account, hackathon_event_registrations.
--     user_id), and the claim the website's cron uses to tell mentors about
--     a booking once (the existing calendar invite and LINE message).
--
-- Posts and notifications are claimed in elemental_posts before sending, so
-- each goes out once. No student name, contact or Discord id is returned to
-- the web; the bot gets channel ids only.
--
-- Prod-first apply (AGENTS.md): additive and idempotent, safe to run twice.
-- Needs 20261201210000_elemental_core.sql and the mentor booking tables.

-- ---------------------------------------------------------------------------
-- Columns and the mentor list
-- ---------------------------------------------------------------------------

-- Production already has this column (the owner page writes it, two starts
-- per hour); the repo's migrations never added it. A no-op there.
ALTER TABLE public.mentor_availability
  ADD COLUMN IF NOT EXISTS minute integer NOT NULL DEFAULT 0;

ALTER TABLE public.mentor_bookings
  ADD COLUMN IF NOT EXISTS elemental_team_id uuid NULL
    REFERENCES public.elemental_teams (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS mentor_bookings_elemental_team_idx
  ON public.mentor_bookings (elemental_team_id)
  WHERE elemental_team_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS mentor_bookings_mentor_slot_idx
  ON public.mentor_bookings (mentor_id, slot_datetime);

COMMENT ON COLUMN public.mentor_bookings.elemental_team_id IS
  'The Elemental island team this booking is for (the whole team talks, in a group room). NULL for other bookings.';

/** Mentor profiles that take part in an edition, and the element of the problem they own. */
CREATE TABLE IF NOT EXISTS public.elemental_mentors (
  edition text NOT NULL REFERENCES public.elemental_editions (key),
  mentor_id uuid NOT NULL REFERENCES public.mentor_profiles (id) ON DELETE CASCADE,
  -- The owner's problem element; NULL for a mentor with no problem of their own.
  element text NULL CHECK (element IS NULL OR element = ANY (public.elemental__elements())),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (edition, mentor_id)
);

CREATE INDEX IF NOT EXISTS elemental_mentors_mentor_idx ON public.elemental_mentors (mentor_id);

ALTER TABLE public.elemental_mentors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.elemental_mentors FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT ALL ON TABLE public.elemental_mentors TO service_role;
DROP POLICY IF EXISTS "admins read elemental_mentors" ON public.elemental_mentors;
CREATE POLICY "admins read elemental_mentors" ON public.elemental_mentors FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

-- ---------------------------------------------------------------------------
-- Internal helpers (double underscore: granted to no one)
-- ---------------------------------------------------------------------------

/** The mentor days, Bangkok dates: lib/hackathon/elemental/owner-mentor.ts MENTOR_DATES. */
CREATE OR REPLACE FUNCTION public.elemental__mentor_days()
RETURNS date[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT ARRAY['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']::date[];
$$;

/** Talks a team may hold that haven't ended yet (pending or accepted). */
CREATE OR REPLACE FUNCTION public.elemental__mentor_open_limit()
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT 2;
$$;

/**
 * Every open 30-minute start of the edition's approved Elemental mentors on
 * the mentor days: their weekly rows on those dates, starting more than 30
 * minutes from p_now, with no pending or accepted booking overlapping it.
 */
CREATE OR REPLACE FUNCTION public.elemental__mentor_open_slots(p_edition text, p_now timestamptz)
RETURNS TABLE (mentor_id uuid, slot timestamptz)
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT a.mentor_id, x.slot
  FROM public.elemental_mentors em
  JOIN public.mentor_profiles mp
    ON mp.id = em.mentor_id AND mp.is_approved AND mp.is_accepting_bookings
  JOIN public.mentor_availability a ON a.mentor_id = em.mentor_id
  JOIN LATERAL unnest(public.elemental__mentor_days()) AS d(day)
    ON extract(isodow FROM d.day)::integer - 1 = a.day_of_week
  CROSS JOIN LATERAL (
    SELECT (d.day + make_time(a.hour, coalesce(a.minute, 0), 0)) AT TIME ZONE 'Asia/Bangkok' AS slot
  ) x
  WHERE em.edition = p_edition
    AND x.slot > p_now + interval '30 minutes'
    AND NOT EXISTS (
      SELECT 1 FROM public.mentor_bookings b
      WHERE b.mentor_id = a.mentor_id
        AND b.status IN ('pending', 'confirmed')
        AND b.slot_datetime < x.slot + interval '30 minutes'
        AND b.slot_datetime + make_interval(mins => b.duration_minutes) > x.slot
    );
$$;

/** One booking as the door shows it: no student, only the mentor's name and the time. */
CREATE OR REPLACE FUNCTION public.elemental__mentor_booking_json(p_booking public.mentor_bookings)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'booking_id', p_booking.id,
    'mentor_id', p_booking.mentor_id,
    'mentor_name', (SELECT mp.full_name FROM public.mentor_profiles mp WHERE mp.id = p_booking.mentor_id),
    'slot', p_booking.slot_datetime,
    'status', p_booking.status::text,
    'room', p_booking.discord_room);
$$;

/**
 * The door for one team at p_now:
 *   team        {team_id, slot, element, project_name}
 *   confirmed   accepted talks, past and coming (what the goal counts)
 *   pending     bookings waiting for the mentor
 *   open_limit  talks a team may hold that haven't ended yet
 *   can_book    false when the team already holds open_limit of them
 *   bookings    the team's pending and accepted talks that haven't ended, by time
 *   mentors     [{mentor_id, name, title, org, element, owner}] with at least
 *               one slot; owner = they own this team's element's problem
 *   slots       [{mentor_id, slot, owner}]: the team's element owners first,
 *               then by time; without mentors the team already has a talk
 *               coming with, or times that clash with the team's own talks
 */
CREATE OR REPLACE FUNCTION public.elemental__mentor_door(p_team public.elemental_teams, p_now timestamptz)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  WITH mine AS (
    -- bk: the whole row, typed, for elemental__mentor_booking_json.
    SELECT b AS bk, b.mentor_id, b.status, b.slot_datetime, b.duration_minutes FROM public.mentor_bookings b
    WHERE b.elemental_team_id = p_team.id AND b.status IN ('pending', 'confirmed')
  ), upcoming AS (
    SELECT * FROM mine WHERE slot_datetime + make_interval(mins => duration_minutes) > p_now
  ), mentors AS (
    SELECT mp.id, mp.full_name, mp.profession, mp.institution, em.element,
      coalesce(em.element = p_team.element, false) AS owner
    FROM public.elemental_mentors em
    JOIN public.mentor_profiles mp ON mp.id = em.mentor_id
    WHERE em.edition = p_team.edition AND mp.is_approved AND mp.is_accepting_bookings
  ), open AS (
    SELECT s.mentor_id, s.slot, m.owner
    FROM public.elemental__mentor_open_slots(p_team.edition, p_now) s
    JOIN mentors m ON m.id = s.mentor_id
    WHERE NOT EXISTS (SELECT 1 FROM upcoming u WHERE u.mentor_id = s.mentor_id)
      AND NOT EXISTS (
        SELECT 1 FROM upcoming u
        WHERE u.slot_datetime < s.slot + interval '30 minutes'
          AND u.slot_datetime + make_interval(mins => u.duration_minutes) > s.slot)
    ORDER BY m.owner DESC, s.slot, s.mentor_id
    LIMIT 400
  )
  SELECT jsonb_build_object(
    'team', jsonb_build_object('team_id', p_team.id, 'slot', p_team.slot, 'element', p_team.element,
      'project_name', p_team.project_name),
    'confirmed', (SELECT count(*) FROM mine WHERE status = 'confirmed')::integer,
    'pending', (SELECT count(*) FROM upcoming WHERE status = 'pending')::integer,
    'open_limit', public.elemental__mentor_open_limit(),
    'can_book', (SELECT count(*) FROM upcoming) < public.elemental__mentor_open_limit(),
    'bookings', coalesce((
      SELECT jsonb_agg(public.elemental__mentor_booking_json(u.bk) ORDER BY u.slot_datetime) FROM upcoming u
    ), '[]'::jsonb),
    'mentors', coalesce((
      SELECT jsonb_agg(jsonb_build_object('mentor_id', m.id, 'name', m.full_name, 'title', m.profession,
        'org', m.institution, 'element', m.element, 'owner', m.owner) ORDER BY m.owner DESC, m.full_name)
      FROM mentors m WHERE EXISTS (SELECT 1 FROM open o WHERE o.mentor_id = m.id)
    ), '[]'::jsonb),
    'slots', coalesce((
      SELECT jsonb_agg(jsonb_build_object('mentor_id', o.mentor_id, 'slot', o.slot, 'owner', o.owner)
        ORDER BY o.owner DESC, o.slot, o.mentor_id)
      FROM open o
    ), '[]'::jsonb));
$$;

/**
 * Books p_slot with p_mentor_id for the team. A repeat of the same booking
 * returns it with already=true. Errors: bad_slot, slot_taken (not an open
 * slot any more), mentor_limit (the team already has a talk coming with this
 * mentor), team_limit (open_limit talks not ended yet), team_busy (a talk at
 * that time). p_actor: the booker's Discord id, or NULL from the web. p_now:
 * now() from every caller; the SQL tests pass a fixed time.
 */
CREATE OR REPLACE FUNCTION public.elemental__mentor_book(
  p_team public.elemental_teams, p_mentor_id uuid, p_slot timestamptz, p_actor text, p_via text, p_now timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := coalesce(p_now, now());
  v_booking public.mentor_bookings;
BEGIN
  IF p_mentor_id IS NULL OR p_slot IS NULL THEN
    PERFORM public.elemental__fail('bad_slot');
  END IF;
  -- One booker at a time per mentor, then per team (always in this order).
  PERFORM pg_advisory_xact_lock(17741, hashtext('mentor:' || p_mentor_id::text));
  PERFORM pg_advisory_xact_lock(17742, hashtext('team:' || p_team.id::text));

  SELECT * INTO v_booking FROM public.mentor_bookings
  WHERE elemental_team_id = p_team.id AND mentor_id = p_mentor_id AND slot_datetime = p_slot
    AND status IN ('pending', 'confirmed')
  LIMIT 1;
  IF FOUND THEN
    RETURN public.elemental__mentor_booking_json(v_booking) || jsonb_build_object('already', true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.elemental__mentor_open_slots(p_team.edition, v_now) s
                 WHERE s.mentor_id = p_mentor_id AND s.slot = p_slot) THEN
    PERFORM public.elemental__fail('slot_taken');
  END IF;
  IF EXISTS (SELECT 1 FROM public.mentor_bookings b
             WHERE b.elemental_team_id = p_team.id AND b.mentor_id = p_mentor_id
               AND b.status IN ('pending', 'confirmed')
               AND b.slot_datetime + make_interval(mins => b.duration_minutes) > v_now) THEN
    PERFORM public.elemental__fail('mentor_limit');
  END IF;
  IF (SELECT count(*) FROM public.mentor_bookings b
      WHERE b.elemental_team_id = p_team.id AND b.status IN ('pending', 'confirmed')
        AND b.slot_datetime + make_interval(mins => b.duration_minutes) > v_now) >= public.elemental__mentor_open_limit() THEN
    PERFORM public.elemental__fail('team_limit');
  END IF;
  IF EXISTS (SELECT 1 FROM public.mentor_bookings b
             WHERE b.elemental_team_id = p_team.id AND b.status IN ('pending', 'confirmed')
               AND b.slot_datetime < p_slot + interval '30 minutes'
               AND b.slot_datetime + make_interval(mins => b.duration_minutes) > p_slot) THEN
    PERFORM public.elemental__fail('team_busy');
  END IF;

  INSERT INTO public.mentor_bookings (mentor_id, student_id, team_id, elemental_team_id, slot_datetime, duration_minutes, status, notes)
  VALUES (p_mentor_id, NULL, NULL, p_team.id, p_slot, 30, 'pending', NULL)
  RETURNING * INTO v_booking;
  PERFORM public.elemental__audit(p_team.edition, p_actor, 'mentor_book', v_booking.id::text,
    jsonb_build_object('team_id', p_team.id, 'mentor_id', p_mentor_id, 'slot', p_slot, 'via', p_via));
  RETURN public.elemental__mentor_booking_json(v_booking) || jsonb_build_object('already', false);
END;
$$;

/** The live team of the team channel p_channel_id, for one of its members. Errors: not_team_channel, not_team_member. */
CREATE OR REPLACE FUNCTION public.elemental__mentor_channel_team(p_settings public.elemental_settings, p_channel_id text, p_user text)
RETURNS public.elemental_teams
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user text := public.elemental__user(p_user);
  v_team public.elemental_teams;
  v_member public.elemental_members;
BEGIN
  SELECT * INTO v_team FROM public.elemental_teams
  WHERE edition = p_settings.edition AND discord_channel_id = p_channel_id AND public.elemental__is_live(status);
  IF NOT FOUND THEN
    PERFORM public.elemental__fail('not_team_channel');
  END IF;
  v_member := public.elemental__member(p_settings.edition, v_user);
  IF v_member.team_id IS DISTINCT FROM v_team.id THEN
    PERFORM public.elemental__fail('not_team_member');
  END IF;
  RETURN v_team;
END;
$$;

/**
 * The live island team of a signed-in PassionSeed account: its paid sign-up
 * for an event edition (hackathon_event_registrations.user_id, set when they
 * connect Discord on their page), then the island member tied to that
 * sign-up, then their live team; else the live mirror of the sign-up's
 * hackathon team. Returns {state, team_id}; state: ok, no_signup, not_paid,
 * no_team.
 */
CREATE OR REPLACE FUNCTION public.elemental__mentor_web_team(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_reg record;
  v_edition public.elemental_editions;
  v_team_id uuid;
BEGIN
  SELECT r.id, r.event_slug, r.status, r.team_id INTO v_reg
  FROM public.hackathon_event_registrations r
  WHERE p_user_id IS NOT NULL AND r.user_id = p_user_id AND r.status <> 'cancelled'
    AND (public.elemental__event_edition(r.event_slug)).key IS NOT NULL
  ORDER BY (r.status = 'paid') DESC, r.created_at DESC
  LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('state', 'no_signup', 'team_id', NULL);
  END IF;
  IF v_reg.status <> 'paid' THEN
    RETURN jsonb_build_object('state', 'not_paid', 'team_id', NULL);
  END IF;
  v_edition := public.elemental__event_edition(v_reg.event_slug);

  SELECT t.id INTO v_team_id
  FROM public.hackathon_event_registration_members rm
  JOIN public.elemental_members m ON m.registration_member_id = rm.id AND m.edition = v_edition.key
  JOIN public.elemental_teams t ON t.id = m.team_id AND public.elemental__is_live(t.status)
  WHERE rm.registration_id = v_reg.id
  ORDER BY rm.position
  LIMIT 1;
  IF v_team_id IS NULL AND v_reg.team_id IS NOT NULL THEN
    SELECT t.id INTO v_team_id FROM public.elemental_teams t
    WHERE t.edition = v_edition.key AND t.hackathon_team_id = v_reg.team_id AND public.elemental__is_live(t.status);
  END IF;
  IF v_team_id IS NULL THEN
    RETURN jsonb_build_object('state', 'no_team', 'team_id', NULL);
  END IF;
  RETURN jsonb_build_object('state', 'ok', 'team_id', v_team_id);
END;
$$;

-- ---------------------------------------------------------------------------
-- elemental_bot: the /mentor door, team channel updates, nudges, totals
-- ---------------------------------------------------------------------------

/** /mentor in a team channel: the door (elemental__mentor_door). Errors: not_team_channel, not_team_member. */
CREATE OR REPLACE FUNCTION public.elemental_bot_mentor_door(p_guild_id text, p_channel_id text, p_user text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  RETURN public.elemental__mentor_door(public.elemental__mentor_channel_team(v_settings, p_channel_id, p_user), now());
END;
$$;

/** A team member books a slot for the team from its channel (elemental__mentor_book). */
CREATE OR REPLACE FUNCTION public.elemental_bot_mentor_book(
  p_guild_id text, p_channel_id text, p_user text, p_mentor_id uuid, p_slot timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  RETURN public.elemental__mentor_book(
    public.elemental__mentor_channel_team(v_settings, p_channel_id, p_user), p_mentor_id, p_slot, p_user, 'bot', now());
END;
$$;

/**
 * What the bot should post in team channels at p_now, not yet sent
 * (elemental_posts kind = 'mentor_' || kind, key = booking id):
 *   yes     the mentor accepted a talk that hasn't started
 *   no      the mentor declined (or staff cancelled) a talk that hadn't started
 *   remind  an accepted talk starts within the next 60 minutes
 * Live teams with a channel only, soonest first, at most 50 rows. A post
 * that failed 5 times is given up.
 */
CREATE OR REPLACE FUNCTION public.elemental__mentor_updates(p_edition text, p_now timestamptz)
RETURNS TABLE (kind text, booking_id uuid, team_id uuid, channel_id text, slot timestamptz, mentor_name text, room integer)
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  WITH due AS (
    SELECT 'yes'::text AS k, b.id, b.elemental_team_id, b.mentor_id, b.slot_datetime, b.discord_room
    FROM public.mentor_bookings b
    WHERE b.elemental_team_id IS NOT NULL AND b.status = 'confirmed' AND b.slot_datetime > p_now
    UNION ALL
    SELECT 'no'::text, b.id, b.elemental_team_id, b.mentor_id, b.slot_datetime, b.discord_room
    FROM public.mentor_bookings b
    WHERE b.elemental_team_id IS NOT NULL AND b.status = 'cancelled' AND b.slot_datetime > p_now
    UNION ALL
    SELECT 'remind'::text, b.id, b.elemental_team_id, b.mentor_id, b.slot_datetime, b.discord_room
    FROM public.mentor_bookings b
    WHERE b.elemental_team_id IS NOT NULL AND b.status = 'confirmed'
      AND b.slot_datetime > p_now AND b.slot_datetime <= p_now + interval '60 minutes'
  )
  SELECT d.k, d.id, t.id, t.discord_channel_id, d.slot_datetime, mp.full_name, d.discord_room
  FROM due d
  JOIN public.elemental_teams t ON t.id = d.elemental_team_id
  JOIN public.mentor_profiles mp ON mp.id = d.mentor_id
  WHERE t.edition = p_edition AND public.elemental__is_live(t.status) AND t.discord_channel_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.elemental_posts p
      WHERE p.edition = p_edition AND p.kind = 'mentor_' || d.k AND p.key = d.id::text
        AND (p.status <> 'failed' OR p.attempts >= 5))
  ORDER BY d.slot_datetime, d.k
  LIMIT 50;
$$;

/** The team channel posts due now (elemental__mentor_updates), for the bot's poller. */
CREATE OR REPLACE FUNCTION public.elemental_bot_mentor_updates(p_guild_id text)
RETURNS TABLE (kind text, booking_id uuid, team_id uuid, channel_id text, slot timestamptz, mentor_name text, room integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  RETURN QUERY SELECT * FROM public.elemental__mentor_updates(v_settings.edition, now());
END;
$$;

/** Live teams with a channel and fewer than 2 accepted talks: the 7 and 8 Dec 18:00 nudge. */
CREATE OR REPLACE FUNCTION public.elemental_bot_mentor_nudge_targets(p_guild_id text)
RETURNS TABLE (team_id uuid, channel_id text, confirmed integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  RETURN QUERY
  SELECT x.id, x.discord_channel_id, x.c
  FROM (
    SELECT t.id, t.discord_channel_id, t.slot,
      (SELECT count(*) FROM public.mentor_bookings b WHERE b.elemental_team_id = t.id AND b.status = 'confirmed')::integer AS c
    FROM public.elemental_teams t
    WHERE t.edition = v_settings.edition AND public.elemental__is_live(t.status) AND t.discord_channel_id IS NOT NULL
  ) x
  WHERE x.c < 2
  ORDER BY x.slot;
END;
$$;

/**
 * Mentor numbers for staff (/el totals), live teams only:
 *   teams, confirmed (accepted talks), pending, cancelled (bookings of these
 *   teams), zero / one / two_plus (teams by accepted talks), mentors
 *   (approved Elemental mentors), open_slots (open times right now).
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_mentor_totals(p_guild_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v jsonb;
BEGIN
  WITH live AS (
    SELECT t.id FROM public.elemental_teams t
    WHERE t.edition = v_settings.edition AND public.elemental__is_live(t.status)
  ), per AS (
    SELECT l.id,
      count(b.id) FILTER (WHERE b.status = 'confirmed') AS c,
      count(b.id) FILTER (WHERE b.status = 'pending') AS p,
      count(b.id) FILTER (WHERE b.status = 'cancelled') AS x
    FROM live l LEFT JOIN public.mentor_bookings b ON b.elemental_team_id = l.id
    GROUP BY l.id
  )
  SELECT jsonb_build_object(
    'teams', count(*),
    'confirmed', coalesce(sum(c), 0),
    'pending', coalesce(sum(p), 0),
    'cancelled', coalesce(sum(x), 0),
    'zero', count(*) FILTER (WHERE c = 0),
    'one', count(*) FILTER (WHERE c = 1),
    'two_plus', count(*) FILTER (WHERE c >= 2))
  INTO v FROM per;
  RETURN v || jsonb_build_object(
    'mentors', (SELECT count(*) FROM public.elemental_mentors em
                JOIN public.mentor_profiles mp ON mp.id = em.mentor_id AND mp.is_approved
                WHERE em.edition = v_settings.edition),
    'open_slots', (SELECT count(*) FROM public.elemental__mentor_open_slots(v_settings.edition, now())));
END;
$$;

-- ---------------------------------------------------------------------------
-- elemental_web: the same door for a signed-in paid student, and the mentor
-- notifications the website sends (service_role only)
-- ---------------------------------------------------------------------------

/** The door for a signed-in account: {state, ...door}. state: ok, no_signup, not_paid, no_team. */
CREATE OR REPLACE FUNCTION public.elemental_web_mentor_door(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_who jsonb := public.elemental__mentor_web_team(p_user_id);
  v_team public.elemental_teams;
BEGIN
  IF v_who ->> 'state' <> 'ok' THEN
    RETURN jsonb_build_object('state', v_who ->> 'state');
  END IF;
  SELECT * INTO v_team FROM public.elemental_teams WHERE id = (v_who ->> 'team_id')::uuid;
  RETURN jsonb_build_object('state', 'ok') || public.elemental__mentor_door(v_team, now());
END;
$$;

/** Books for the account's team. Errors: no_team, and those of elemental__mentor_book. */
CREATE OR REPLACE FUNCTION public.elemental_web_mentor_book(p_user_id uuid, p_mentor_id uuid, p_slot timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_who jsonb := public.elemental__mentor_web_team(p_user_id);
  v_team public.elemental_teams;
BEGIN
  IF v_who ->> 'state' <> 'ok' THEN
    PERFORM public.elemental__fail('no_team', v_who ->> 'state');
  END IF;
  SELECT * INTO v_team FROM public.elemental_teams WHERE id = (v_who ->> 'team_id')::uuid FOR UPDATE;
  RETURN public.elemental__mentor_book(v_team, p_mentor_id, p_slot, NULL, 'web', now());
END;
$$;

/**
 * Claims mentor notifications that are due, each once (elemental_posts kind
 * p_kind, key = booking id; a claim not marked within 10 minutes, or marked
 * failed, can be claimed again, 5 tries at most):
 *   mentor_invite   a pending or accepted Elemental talk that hasn't started:
 *                   the existing calendar invite and LINE message to the mentor
 *   mentor_remind   an accepted talk starting within 60 minutes: LINE, for a
 *                   mentor who connected LINE
 * p_booking_id: only that booking (the web booking claims its own invite).
 * Returns the claimed bookings with the team's plot, element and project
 * name, never a student.
 */
CREATE OR REPLACE FUNCTION public.elemental_web_mentor_notify_claim(
  p_kind text, p_limit integer DEFAULT 20, p_booking_id uuid DEFAULT NULL)
RETURNS TABLE (booking_id uuid, mentor_id uuid, slot timestamptz, status text, room integer,
  team_slot integer, element text, project_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  r record;
  v_ok boolean;
BEGIN
  IF p_kind IS NULL OR p_kind NOT IN ('mentor_invite', 'mentor_remind') THEN
    PERFORM public.elemental__fail('bad_kind');
  END IF;
  FOR r IN
    SELECT b.id, b.mentor_id, b.slot_datetime, b.status::text AS status, b.discord_room,
      t.edition, t.slot AS team_slot, t.element, t.project_name
    FROM public.mentor_bookings b
    JOIN public.elemental_teams t ON t.id = b.elemental_team_id
    WHERE (p_booking_id IS NULL OR b.id = p_booking_id)
      AND b.slot_datetime > now()
      AND CASE p_kind
            WHEN 'mentor_invite' THEN b.status IN ('pending', 'confirmed')
            ELSE b.status = 'confirmed' AND b.slot_datetime <= now() + interval '60 minutes'
          END
      AND NOT EXISTS (
        SELECT 1 FROM public.elemental_posts p
        WHERE p.edition = t.edition AND p.kind = p_kind AND p.key = b.id::text
          AND (p.status = 'sent' OR p.attempts >= 5
               OR (p.status = 'claimed' AND p.claimed_at > now() - interval '10 minutes')))
    ORDER BY b.slot_datetime
    LIMIT greatest(least(coalesce(p_limit, 20), 100), 1)
  LOOP
    v_ok := NULL;
    INSERT INTO public.elemental_posts AS p (edition, kind, key, status, claimed_at, attempts)
    VALUES (r.edition, p_kind, r.id::text, 'claimed', now(), 1)
    ON CONFLICT (edition, kind, key) DO UPDATE
      SET status = 'claimed', claimed_at = now(), attempts = p.attempts + 1
      WHERE p.attempts < 5
        AND (p.status = 'failed' OR (p.status = 'claimed' AND p.claimed_at <= now() - interval '10 minutes'))
    RETURNING true INTO v_ok;
    IF coalesce(v_ok, false) THEN
      booking_id := r.id;
      mentor_id := r.mentor_id;
      slot := r.slot_datetime;
      status := r.status;
      room := r.discord_room;
      team_slot := r.team_slot;
      element := r.element;
      project_name := r.project_name;
      RETURN NEXT;
    END IF;
  END LOOP;
END;
$$;

/** Marks a claimed mentor notification sent, or failed (claimable again). */
CREATE OR REPLACE FUNCTION public.elemental_web_mentor_notify_mark(p_kind text, p_booking_id uuid, p_sent boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ok boolean;
BEGIN
  UPDATE public.elemental_posts p
  SET status = CASE WHEN p_sent THEN 'sent' ELSE 'failed' END,
      sent_at = CASE WHEN p_sent THEN now() END
  FROM public.mentor_bookings b
  JOIN public.elemental_teams t ON t.id = b.elemental_team_id
  WHERE b.id = p_booking_id AND p.edition = t.edition AND p.kind = p_kind AND p.key = b.id::text
    AND p.status = 'claimed'
  RETURNING true INTO v_ok;
  RETURN coalesce(v_ok, false);
END;
$$;

-- ---------------------------------------------------------------------------
-- Grants, as every elemental migration does: nothing for PUBLIC, anon or
-- authenticated; helpers for no one; elemental_bot_* for the bot and
-- service_role; elemental_web_* for service_role only.
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'elemental__mentor_days', 'elemental__mentor_open_limit', 'elemental__mentor_open_slots',
        'elemental__mentor_booking_json', 'elemental__mentor_door', 'elemental__mentor_book',
        'elemental__mentor_channel_team', 'elemental__mentor_web_team', 'elemental__mentor_updates',
        'elemental_bot_mentor_door', 'elemental_bot_mentor_book', 'elemental_bot_mentor_updates',
        'elemental_bot_mentor_nudge_targets', 'elemental_bot_mentor_totals',
        'elemental_web_mentor_door', 'elemental_web_mentor_book',
        'elemental_web_mentor_notify_claim', 'elemental_web_mentor_notify_mark')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, elemental_bot', fn.sig);
    IF fn.proname LIKE 'elemental\_\_%' THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM service_role', fn.sig);
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn.sig);
    END IF;
    IF fn.proname LIKE 'elemental\_bot\_%' THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO elemental_bot', fn.sig);
    END IF;
  END LOOP;
END;
$$;
