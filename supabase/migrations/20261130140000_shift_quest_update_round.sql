-- SHIFT High Island: the peer update round at the campfire (code name update round).
--
-- Founder decisions, 2026-11-30: the island's daily action was a note typed
-- into nothing ("dont just log content like this... book a p2p update"). Now
-- a student books a seat at tonight's update round from the island, and the
-- Discord bot, speaking as P'Seed (PassionSeed's pixel mascot), runs that round at the
-- campfire: each person says out loud what they did, what they will do next
-- and where they are stuck. Peers, not mentors: there is no mentor booking.
--
-- Safeguarding (docs/project/PROJECTSEED-SAFEGUARDING.md): the round is group
-- voice in the public SHIFT server's campfire room, never a private channel.
-- The bot pings the booked students by mention in the public news channel,
-- never by DM. What a student sees about other bookings is a total only, never
-- a name or a Discord id (the website's read). The bot's read carries the
-- booked Discord ids so it can mention them in the server, where display
-- names are already public; it never stores a name.
--
-- This file adds:
--
--   * shift_quest_settings.update_round_enabled (on by default) and
--     update_round_time (19:10 Bangkok by default, 17:00 to 21:00). Booking
--     for a night closes at its round time. The switch is /admin feature
--     update_round (shift_quest__set_feature), shown in
--     shift_quest_admin_status.
--   * A night has a round when the switch is on and an active season covers
--     that Bangkok day (shift_quest_seasons: starts_on to ends_on). Nothing
--     here runs between seasons.
--   * shift_quest_update_bookings(member_id, day, created_at, attended_at):
--     one row per member per Bangkok day. RLS on, no policies, no grant but
--     service_role's: reached only through the functions below. A member id,
--     a date and two times; no text, no name.
--   * shift_quest_update_posts(day, channel_id, message_id, claimed_at,
--     posted_at): the bot's ledger of the one round message a night (claim,
--     send, compare-and-set mark), as shift_quest_call_posts. No person.
--   * The website's (shift_quest_web and service_role, never the bot's):
--       - shift_quest_update_round(actor): the caller's state (below).
--       - shift_quest_update_book(actor, day): books the caller's seat for
--         day, which must be the open night (tonight before its round time,
--         else tomorrow when tomorrow has a round): else 'sq:round_closed'.
--         Students only ('sq:not_allowed' for staff), consent on file when
--         the island requires it ('sq:consent_required'). Idempotent.
--         Audited update_book. Returns the state.
--       - shift_quest_update_cancel(actor, day): gives the seat back before
--         that night's round time ('sq:round_closed' after it). Idempotent.
--         Audited update_cancel. Returns the state.
--     The state: null when no round is tonight or bookable next; else
--     {time 'HH:MI', today, can_book,
--      tonight: null | {day, booked, attended, count, round_at, end_at,
--                       phase 'open' | 'live' | 'over'},
--      next: null | {day, booked, count}}. count is how many students booked
--     that night: a total, never who.
--   * The bot's (shift_quest_bot and service_role, never the website's):
--       - shift_quest_update_today(): tonight's round, or null:
--         {day, ping_at, round_at, end_at (unix seconds), channel_id (news),
--          coworking_channel_id, booked: [{id, attended}] (Discord ids,
--          sorted), due, message_id, message_channel_id}.
--       - shift_quest_update_claim(day, channel) and
--         shift_quest_update_mark(day, channel, message): one round message a
--         night, restart-safe, as the campfire call's claim and mark.
--       - shift_quest_update_attended(day, ids): the Discord ids in the
--         campfire voice room now; every booked student among them gets
--         attended_at (the first check that saw them). Only from 5 minutes
--         before the round to 35 minutes after it (19:05 to 19:45 by
--         default). Returns how many were newly marked.
--   * An attended round counts as an active day:
--       - shift_quest__visited_on (20261130130000's glue, CREATE OR REPLACE):
--         true also when the member attended that day's round, so the daily
--         fact DM skips them and every reader of shift_quest__daily_active
--         counts the day.
--       - shift_quest__island_turnout (20261130100000, CREATE OR REPLACE):
--         the lanterns count student-days with a daily line OR an attended
--         round (one lantern per student per day either way).
--   * shift_quest__daily_island (20261130120000, CREATE OR REPLACE): the
--     daily fact DM's island facts gain round {at 'HH:MI', until (unix
--     seconds)} while tonight's round is still bookable, so the DM can say
--     when tonight's round is. A fact, never a question.
--   * shift_quest__set_feature (20261121090000's body plus 'update_round')
--     and shift_quest_admin_status (20261130120000's body plus
--     update_round_enabled and update_round_time).
--
-- SHIFT cohort weeks: the campfire call pauses itself while a SHIFT cohort
-- round is in session (bot/src/quests/call.ts, roundsInSession), because
-- shift-voice records voice time then and the call promises nobody counts
-- it. The update round does not pause: it promises nothing about time, the
-- island has already taken the bookings, and a round that silently vanished
-- would break that promise. The bot posts its own message either way.
--
-- shift_quest_schema_version() is not changed (other files this week leave
-- it too): the website and the bot detect these functions by calling them
-- and treat SQLSTATE 42883 (undefined function) as "not yet".
--
-- Grants are per function, no grant loop. Mirrored in
-- supabase/tests/shift_quests/run-local.sh (web_only and web_allow),
-- db_rules.ts, web_board.ts, web_canvas.ts, update_round.ts and
-- docs/runbooks/shift-high-island-checks.sql.
--
-- Prod-first apply: additive and idempotent (ADD COLUMN IF NOT EXISTS,
-- CREATE TABLE / INDEX IF NOT EXISTS, CREATE OR REPLACE with unchanged
-- signatures and return types for replaced functions, grants re-asserted).
-- Needs 20261130100000, 20261130120000 and 20261130130000 applied first.
-- No existing CHECK, table or outbox kind is touched.

-- ---------------------------------------------------------------------------
-- Settings and tables
-- ---------------------------------------------------------------------------

ALTER TABLE public.shift_quest_settings
  ADD COLUMN IF NOT EXISTS update_round_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.shift_quest_settings
  ADD COLUMN IF NOT EXISTS update_round_time time NOT NULL DEFAULT '19:10'
  CHECK (update_round_time BETWEEN time '17:00' AND time '21:00');

CREATE TABLE IF NOT EXISTS public.shift_quest_update_bookings (
  member_id uuid NOT NULL REFERENCES public.shift_quest_members(id) ON DELETE CASCADE,
  -- The Bangkok day of the round.
  day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- The first bot check that saw the member in the campfire voice room during the round's window.
  attended_at timestamptz NULL,
  PRIMARY KEY (member_id, day)
);

CREATE INDEX IF NOT EXISTS shift_quest_update_bookings_day
  ON public.shift_quest_update_bookings (day);

COMMENT ON TABLE public.shift_quest_update_bookings IS
  'SHIFT Island update round: one row per member per Bangkok day they booked a seat (and when the bot saw them at the campfire). No text, no name.';

CREATE TABLE IF NOT EXISTS public.shift_quest_update_posts (
  -- One round message per Bangkok day.
  day date PRIMARY KEY,
  channel_id text NOT NULL CHECK (channel_id ~ '^[0-9]{5,25}$'),
  message_id text NULL CHECK (message_id IS NULL OR message_id ~ '^[0-9]{5,25}$'),
  -- A bot process claims the day before it sends, so a restart between send
  -- and mark never posts (and pings) twice.
  claimed_at timestamptz NULL,
  posted_at timestamptz NULL
);

COMMENT ON TABLE public.shift_quest_update_posts IS
  'SHIFT Island update round: one Discord message per Bangkok day (channel, message id, claim and post times). Never a person, a name or a count.';

ALTER TABLE public.shift_quest_update_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_quest_update_posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shift_quest_update_bookings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.shift_quest_update_posts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.shift_quest_update_bookings TO service_role;
GRANT ALL ON public.shift_quest_update_posts TO service_role;

-- ---------------------------------------------------------------------------
-- Helpers (double underscore: no login runs them)
-- ---------------------------------------------------------------------------

/**
 * The round's clock on p_day, Bangkok: 'ping' 5 minutes before the round
 * (the bot mentions who booked), 'round' the round time (booking closes, the
 * round is posted), 'end' 35 minutes after it (the last attendance check).
 * Null for anything else.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__update_at(p_day date, p_what text)
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.shift_quest__bkk_start(p_day) + s.update_round_time::interval + CASE p_what
    WHEN 'ping' THEN interval '-5 minutes'
    WHEN 'round' THEN interval '0 minutes'
    WHEN 'end' THEN interval '35 minutes'
  END
  FROM public.shift_quest_settings s
  WHERE s.id;
$$;

/** Whether p_day (Bangkok) has a round: the switch on and an active season covering the day. */
CREATE OR REPLACE FUNCTION public.shift_quest__update_day_on(p_day date)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_season public.shift_quest_seasons := public.shift_quest__active_season();
BEGIN
  RETURN p_day IS NOT NULL
    AND COALESCE((public.shift_quest__settings()).update_round_enabled, false)
    AND v_season.id IS NOT NULL
    AND p_day BETWEEN v_season.starts_on AND v_season.ends_on;
END;
$$;

/**
 * The night a booking at p_now is for: tonight while it has a round and its
 * round time has not come, else tomorrow when tomorrow has a round, else null.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__update_open_day(p_now timestamptz)
RETURNS date
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (p_now AT TIME ZONE 'Asia/Bangkok')::date;
BEGIN
  IF p_now IS NULL THEN
    RETURN NULL;
  END IF;
  IF public.shift_quest__update_day_on(v_today) AND p_now < public.shift_quest__update_at(v_today, 'round') THEN
    RETURN v_today;
  END IF;
  IF public.shift_quest__update_day_on(v_today + 1) THEN
    RETURN v_today + 1;
  END IF;
  RETURN NULL;
END;
$$;

/** The booked students of p_day's round (onboarded, not erased, a Discord link, no role): who the bot reads. */
CREATE OR REPLACE FUNCTION public.shift_quest__update_booked(p_day date)
RETURNS TABLE (member_id uuid, discord_user_id text, attended boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.member_id, m.discord_user_id, b.attended_at IS NOT NULL
  FROM public.shift_quest_update_bookings b
  JOIN public.shift_quest_members m ON m.id = b.member_id
  WHERE b.day = p_day
    AND m.erased_at IS NULL
    AND m.discord_user_id IS NOT NULL
    AND m.onboarded_at IS NOT NULL
    AND cardinality(m.roles) = 0;
$$;

/** How many students booked p_day's round: a total, never who. */
CREATE OR REPLACE FUNCTION public.shift_quest__update_count(p_day date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer FROM public.shift_quest__update_booked(p_day);
$$;

/** Whether the member may book: a student (onboarded, no role, not erased) with consent on file when it is required. */
CREATE OR REPLACE FUNCTION public.shift_quest__update_may_book(p_member uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT m.erased_at IS NULL
      AND m.onboarded_at IS NOT NULL
      AND cardinality(m.roles) = 0
      AND public.shift_quest__consent_ok(m.id)
    FROM public.shift_quest_members m WHERE m.id = p_member
  ), false);
$$;

/**
 * The member's update round state at p_now (see the header): null when
 * tonight has no round and no night is bookable; else tonight's round (when
 * there is one) with its phase, and next, the night a booking is for when it
 * is not tonight. Counts only, never who.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__update_state(p_member uuid, p_now timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.shift_quest_settings := public.shift_quest__settings();
  v_today date := (p_now AT TIME ZONE 'Asia/Bangkok')::date;
  v_open date := public.shift_quest__update_open_day(p_now);
  v_tonight boolean := public.shift_quest__update_day_on(v_today);
  v_round timestamptz;
  v_end timestamptz;
  v_row public.shift_quest_update_bookings;
BEGIN
  IF p_now IS NULL OR (NOT v_tonight AND v_open IS NULL) THEN
    RETURN NULL;
  END IF;
  v_round := public.shift_quest__update_at(v_today, 'round');
  v_end := public.shift_quest__update_at(v_today, 'end');
  SELECT * INTO v_row FROM public.shift_quest_update_bookings b WHERE b.member_id = p_member AND b.day = v_today;
  RETURN jsonb_build_object(
    'time', to_char(s.update_round_time, 'HH24:MI'),
    'today', to_char(v_today, 'YYYY-MM-DD'),
    'can_book', public.shift_quest__update_may_book(p_member),
    'tonight', CASE WHEN v_tonight THEN jsonb_build_object(
      'day', to_char(v_today, 'YYYY-MM-DD'),
      'booked', v_row.member_id IS NOT NULL,
      'attended', v_row.attended_at IS NOT NULL,
      'count', public.shift_quest__update_count(v_today),
      'round_at', extract(epoch FROM v_round)::bigint,
      'end_at', extract(epoch FROM v_end)::bigint,
      'phase', CASE WHEN p_now < v_round THEN 'open' WHEN p_now < v_end THEN 'live' ELSE 'over' END
    ) END,
    'next', CASE WHEN v_open IS NOT NULL AND v_open <> v_today THEN jsonb_build_object(
      'day', to_char(v_open, 'YYYY-MM-DD'),
      'booked', EXISTS (SELECT 1 FROM public.shift_quest_update_bookings b WHERE b.member_id = p_member AND b.day = v_open),
      'count', public.shift_quest__update_count(v_open)
    ) END
  );
END;
$$;

/**
 * Whether the round message of p_day may be sent at p_now: from 'ping' to
 * 'end', with a news channel set, someone booked, no message recorded and no
 * claim in the last 3 minutes.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__update_due(p_day date, p_now timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    p_now >= public.shift_quest__update_at(p_day, 'ping')
      AND p_now < public.shift_quest__update_at(p_day, 'end')
      AND (public.shift_quest__settings()).news_channel_id IS NOT NULL
      AND public.shift_quest__update_count(p_day) > 0
      AND NOT EXISTS (
        SELECT 1 FROM public.shift_quest_update_posts p
        WHERE p.day = p_day AND (p.message_id IS NOT NULL OR p.claimed_at > p_now - interval '3 minutes')
      ),
    false
  );
$$;

/** What shift_quest_update_today answers at p_now (see the header); null when tonight has no round. */
CREATE OR REPLACE FUNCTION public.shift_quest__update_today(p_now timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.shift_quest_settings := public.shift_quest__settings();
  v_day date := (p_now AT TIME ZONE 'Asia/Bangkok')::date;
  v_row public.shift_quest_update_posts;
BEGIN
  IF p_now IS NULL OR NOT public.shift_quest__update_day_on(v_day) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_row FROM public.shift_quest_update_posts p WHERE p.day = v_day;
  RETURN jsonb_build_object(
    'day', to_char(v_day, 'YYYY-MM-DD'),
    'ping_at', extract(epoch FROM public.shift_quest__update_at(v_day, 'ping'))::bigint,
    'round_at', extract(epoch FROM public.shift_quest__update_at(v_day, 'round'))::bigint,
    'end_at', extract(epoch FROM public.shift_quest__update_at(v_day, 'end'))::bigint,
    'channel_id', s.news_channel_id,
    'coworking_channel_id', s.coworking_channel_id,
    'booked', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', x.discord_user_id, 'attended', x.attended) ORDER BY x.discord_user_id)
      FROM public.shift_quest__update_booked(v_day) x
    ), '[]'::jsonb),
    'due', public.shift_quest__update_due(v_day, p_now),
    'message_id', v_row.message_id,
    'message_channel_id', CASE WHEN v_row.message_id IS NOT NULL THEN v_row.channel_id END
  );
END;
$$;

/**
 * The claim at p_now: 'new' (claimed now), 'stale' (claimed 3 or more
 * minutes ago and never marked: the bot looks for its own message first, and
 * sends nothing when it cannot look), or null (not due, or p_day is not
 * p_now's Bangkok day). 'sq:bad_input' for a missing day or a channel that is
 * not a snowflake.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__update_claim(p_day date, p_channel text, p_now timestamptz)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.shift_quest_update_posts;
BEGIN
  IF p_day IS NULL OR p_channel IS NULL OR p_channel !~ '^[0-9]{5,25}$' THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  IF p_now IS NULL OR p_day <> (p_now AT TIME ZONE 'Asia/Bangkok')::date
     OR NOT public.shift_quest__update_day_on(p_day)
     OR NOT public.shift_quest__update_due(p_day, p_now) THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.shift_quest_update_posts (day, channel_id, claimed_at)
  VALUES (p_day, p_channel, p_now)
  ON CONFLICT (day) DO NOTHING;
  IF FOUND THEN
    RETURN 'new';
  END IF;
  SELECT * INTO v_row FROM public.shift_quest_update_posts p WHERE p.day = p_day FOR UPDATE;
  IF v_row.message_id IS NOT NULL OR v_row.claimed_at > p_now - interval '3 minutes' THEN
    RETURN NULL;
  END IF;
  UPDATE public.shift_quest_update_posts SET channel_id = p_channel, claimed_at = p_now WHERE day = p_day;
  RETURN CASE WHEN v_row.claimed_at IS NULL THEN 'new' ELSE 'stale' END;
END;
$$;

/**
 * The booked students among p_ids (the Discord ids in the campfire voice room
 * now) get attended_at = p_now, once. Only for today's round, from 'ping' to
 * 15 seconds after 'end' (the bot's clock and the database's differ by a
 * request's time). Non-snowflakes are dropped, at most 200 ids are read, none
 * is stored. Returns how many were newly marked, or null outside the window.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__update_attend(p_day date, p_ids text[], p_now timestamptz)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ids text[];
  v_count integer;
BEGIN
  IF p_day IS NULL OR p_now IS NULL OR p_day <> (p_now AT TIME ZONE 'Asia/Bangkok')::date
     OR NOT public.shift_quest__update_day_on(p_day)
     OR p_now < public.shift_quest__update_at(p_day, 'ping')
     OR p_now >= public.shift_quest__update_at(p_day, 'end') + interval '15 seconds' THEN
    RETURN NULL;
  END IF;
  v_ids := ARRAY(
    SELECT DISTINCT x FROM (SELECT unnest(COALESCE(p_ids, '{}'::text[])) AS x LIMIT 200) ids
    WHERE x ~ '^[0-9]{5,25}$'
  );
  UPDATE public.shift_quest_update_bookings b
  SET attended_at = p_now
  FROM public.shift_quest__update_booked(p_day) k
  WHERE b.member_id = k.member_id AND b.day = p_day AND b.attended_at IS NULL
    AND k.discord_user_id = ANY (v_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- The website's
-- ---------------------------------------------------------------------------

/**
 * The caller's update round state (shift_quest__update_state at now()). Same
 * gate as shift_quest_island_daily: a null or unknown actor, or one who has
 * not finished /start and holds no role, is 'sq:not_started'. Staff read the
 * totals with can_book false.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_update_round(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
BEGIN
  IF v_member.onboarded_at IS NULL AND cardinality(v_member.roles) = 0 THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  RETURN public.shift_quest__update_state(v_member.id, now());
END;
$$;

/**
 * Books the caller's seat at p_day's round. p_day must be the open night
 * (shift_quest__update_open_day): else 'sq:round_closed'. Students only
 * ('sq:not_allowed' for staff), consent on file when required
 * ('sq:consent_required'), 'sq:bad_input' for a missing day. Booking twice
 * changes nothing. Audited update_book. Returns the state.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_update_book(p_actor text, p_day date)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__student(p_actor);
BEGIN
  IF cardinality(v_member.roles) > 0 THEN
    PERFORM public.shift_quest__fail('not_allowed');
  END IF;
  IF p_day IS NULL THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  IF NOT public.shift_quest__consent_ok(v_member.id) THEN
    PERFORM public.shift_quest__fail('consent_required');
  END IF;
  IF p_day IS DISTINCT FROM public.shift_quest__update_open_day(now()) THEN
    PERFORM public.shift_quest__fail('round_closed');
  END IF;
  INSERT INTO public.shift_quest_update_bookings (member_id, day)
  VALUES (v_member.id, p_day)
  ON CONFLICT (member_id, day) DO NOTHING;
  IF FOUND THEN
    PERFORM public.shift_quest__audit(v_member.id, 'update_book', 'member', v_member.id);
  END IF;
  RETURN public.shift_quest__update_state(v_member.id, now());
END;
$$;

/**
 * Gives the caller's seat at p_day's round back, before that night's round
 * time: 'sq:round_closed' from then (an attended seat stays). 'sq:bad_input'
 * for a missing day. Cancelling a seat never booked changes nothing. Audited
 * update_cancel. Returns the state.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_update_cancel(p_actor text, p_day date)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__student(p_actor);
BEGIN
  IF p_day IS NULL THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  IF now() >= public.shift_quest__update_at(p_day, 'round') THEN
    PERFORM public.shift_quest__fail('round_closed');
  END IF;
  DELETE FROM public.shift_quest_update_bookings b
  WHERE b.member_id = v_member.id AND b.day = p_day AND b.attended_at IS NULL;
  IF FOUND THEN
    PERFORM public.shift_quest__audit(v_member.id, 'update_cancel', 'member', v_member.id);
  END IF;
  RETURN public.shift_quest__update_state(v_member.id, now());
END;
$$;

-- ---------------------------------------------------------------------------
-- The bot's
-- ---------------------------------------------------------------------------

/** Tonight's round as the bot should run it now (shift_quest__update_today at now()), or null. */
CREATE OR REPLACE FUNCTION public.shift_quest_update_today()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.shift_quest__update_today(now());
END;
$$;

/** Claims tonight's round message before the bot sends it (shift_quest__update_claim at now()). */
CREATE OR REPLACE FUNCTION public.shift_quest_update_claim(p_day date, p_channel text)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.shift_quest__update_claim(p_day, p_channel, now());
END;
$$;

/**
 * Records the night's round message, compare and set: stored only while no
 * message is recorded for p_day. Returns the message id stored afterwards (a
 * second bot process that posted too gets the first one's id and deletes its
 * own). 'sq:bad_input' for a missing day or a channel or message that is not a
 * snowflake.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_update_mark(p_day date, p_channel text, p_message text)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id text;
BEGIN
  IF p_day IS NULL OR p_channel IS NULL OR p_channel !~ '^[0-9]{5,25}$'
     OR p_message IS NULL OR p_message !~ '^[0-9]{5,25}$' THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  INSERT INTO public.shift_quest_update_posts AS p (day, channel_id, message_id, posted_at)
  VALUES (p_day, p_channel, p_message, now())
  ON CONFLICT (day) DO UPDATE
  SET channel_id = EXCLUDED.channel_id, message_id = EXCLUDED.message_id, posted_at = EXCLUDED.posted_at
  WHERE p.message_id IS NULL;
  SELECT p.message_id INTO v_id FROM public.shift_quest_update_posts p WHERE p.day = p_day;
  RETURN v_id;
END;
$$;

/** Who sits at the campfire now, during tonight's round window (shift_quest__update_attend at now()). */
CREATE OR REPLACE FUNCTION public.shift_quest_update_attended(p_day date, p_ids text[])
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.shift_quest__update_attend(p_day, p_ids, now());
END;
$$;

-- ---------------------------------------------------------------------------
-- An attended round counts as an active day
-- ---------------------------------------------------------------------------

/**
 * 20261130130000's glue, plus: true also when the member attended that
 * Bangkok day's update round. Effect: the daily fact DM skips them, and
 * shift_quest__daily_active counts the day.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__visited_on(p_member uuid, p_day date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.shift_quest_island_opens o
    WHERE o.member_id = p_member AND o.bangkok_day = p_day
  ) OR EXISTS (
    SELECT 1 FROM public.shift_quest_update_bookings b
    WHERE b.member_id = p_member AND b.day = p_day AND b.attended_at IS NOT NULL
  );
$$;

COMMENT ON FUNCTION public.shift_quest__visited_on(uuid, date) IS
  'True when the member opened the island (shift_quest_island_opens) or attended the update round (shift_quest_update_bookings) on that Bangkok day. 20261130140000.';

/**
 * 20261130100000's turnout, plus attended update rounds: student-days with a
 * daily line OR an attended round in the active season's current week (one
 * lantern per student per day either way), target 32. Same weeks, same
 * shape: {count, students, target, from, to}, or null without an active season.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__island_turnout(p_today date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_season public.shift_quest_seasons := public.shift_quest__active_season();
  v_from date;
  v_to date;
  v_count integer := 0;
  v_students integer := 0;
BEGIN
  IF v_season.id IS NULL THEN
    RETURN NULL;
  END IF;
  IF p_today <= v_season.demo_day THEN
    v_to := v_season.demo_day - 7 * ((v_season.demo_day - p_today) / 7);
  ELSE
    v_to := p_today;
  END IF;
  v_from := GREATEST(v_to - 6, v_season.starts_on);

  SELECT count(*)::integer, count(DISTINCT x.member_id)::integer INTO v_count, v_students
  FROM (
    SELECT e.member_id, (e.created_at AT TIME ZONE 'Asia/Bangkok')::date AS day
    FROM public.shift_quest_progress e
    WHERE e.kind = 'note'
      AND char_length(COALESCE(e.learned, '')) >= 10
      AND e.created_at >= public.shift_quest__bkk_start(v_from)
      AND e.created_at < public.shift_quest__bkk_start(v_to + 1)
    UNION
    SELECT b.member_id, b.day
    FROM public.shift_quest_update_bookings b
    WHERE b.attended_at IS NOT NULL
      AND b.day BETWEEN v_from AND v_to
  ) x
  JOIN public.shift_quest_members m ON m.id = x.member_id
  WHERE m.erased_at IS NULL
    AND m.onboarded_at IS NOT NULL
    AND cardinality(m.roles) = 0;

  RETURN jsonb_build_object(
    'count', v_count, 'students', v_students, 'target', 32,
    'from', to_char(v_from, 'YYYY-MM-DD'), 'to', to_char(v_to, 'YYYY-MM-DD')
  );
END;
$$;

/**
 * 20261130120000's island facts for the daily DM, plus round {at, until}
 * while p_day's update round is still bookable now (until: its round time,
 * unix seconds, so a DM sent late leaves the line out). Numbers and a time only.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_island(p_day date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_l jsonb := public.shift_quest__lanterns(p_day);
  v_lit integer;
  v_target integer;
  v_facts jsonb;
  v_round jsonb := '{}'::jsonb;
BEGIN
  IF public.shift_quest__update_day_on(p_day) AND now() < public.shift_quest__update_at(p_day, 'round') THEN
    v_round := jsonb_build_object('round', jsonb_build_object(
      'at', to_char((public.shift_quest__settings()).update_round_time, 'HH24:MI'),
      'until', extract(epoch FROM public.shift_quest__update_at(p_day, 'round'))::bigint
    ));
  END IF;
  IF jsonb_typeof(v_l -> 'lit') = 'number' AND jsonb_typeof(v_l -> 'target') = 'number' THEN
    v_lit := (v_l ->> 'lit')::numeric::integer;
    v_target := (v_l ->> 'target')::numeric::integer;
    IF v_target BETWEEN 1 AND 10000 AND v_lit BETWEEN 0 AND 10000 THEN
      v_facts := jsonb_build_object('lanterns', jsonb_build_object('lit', LEAST(v_lit, v_target), 'target', v_target));
    END IF;
  END IF;
  RETURN COALESCE(v_facts, jsonb_build_object('active', public.shift_quest__daily_active_count(p_day))) || v_round;
END;
$$;

-- ---------------------------------------------------------------------------
-- The switch and the admin status
-- ---------------------------------------------------------------------------

/**
 * 20261121090000's body ('squads', 'campfire_call', 'campfire_call_ping',
 * 'away'), plus 'update_round' (20261130140000). No blockers. Reached through
 * shift_quest_admin_set's ELSE branch, which audits 'settings_<key>'.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__set_feature(p_key text, p_on boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_key = 'squads' THEN
    UPDATE public.shift_quest_settings SET squads_enabled = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  IF p_key = 'campfire_call' THEN
    UPDATE public.shift_quest_settings SET campfire_call_enabled = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  IF p_key = 'campfire_call_ping' THEN
    UPDATE public.shift_quest_settings SET campfire_call_ping = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  -- 20261121090000_shift_quest_away: the come-back DM and the return card.
  IF p_key = 'away' THEN
    UPDATE public.shift_quest_settings SET away_enabled = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  -- 20261130140000_shift_quest_update_round: booking on the island and the bot's round.
  IF p_key = 'update_round' THEN
    UPDATE public.shift_quest_settings SET update_round_enabled = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  RETURN false;
END;
$$;

/** 20261130120000_shift_quest_social's body, plus update_round_enabled and update_round_time (20261130140000). */
CREATE OR REPLACE FUNCTION public.shift_quest_admin_status(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me public.shift_quest_members := public.shift_quest__staff(p_actor, ARRAY['admin']);
  s public.shift_quest_settings := public.shift_quest__settings();
BEGIN
  RETURN jsonb_build_object(
    'settings', jsonb_build_object(
      'student_role_ids', to_jsonb(s.student_role_ids),
      'help_channel_id', s.help_channel_id,
      'staff_channel_id', s.staff_channel_id,
      'celebrate_channel_id', s.celebrate_channel_id,
      'coworking_channel_id', s.coworking_channel_id,
      -- 20261111094000_shift_quest_live.
      'live_channel_id', s.live_channel_id,
      'suggest_channel_id', s.suggest_channel_id,
      -- 20261118130000_shift_quest_island_news_daily.
      'news_channel_id', s.news_channel_id,
      -- 20261120120000_shift_quest_deep_fire: the deep fire's lobby.
      'deepfire_channel_id', s.deepfire_channel_id,
      'awards_enabled', s.awards_enabled,
      'redemption_enabled', s.redemption_enabled,
      'sharing_enabled', s.sharing_enabled,
      'reminders_enabled', s.reminders_enabled,
      'reward_terms', s.reward_terms IS NOT NULL,
      'redemption_terms', s.redemption_terms IS NOT NULL,
      'fulfillment_process', s.fulfillment_process IS NOT NULL,
      'fulfillment_owner', s.fulfillment_owner,
      -- 20261111090800_shift_quests_seasons (off before it; hook in 20261111090700).
      'squads_enabled', COALESCE((public.shift_quest__feature_flags() ->> 'squads')::boolean, false),
      -- 20261118150000_shift_quest_campfire_call.
      'campfire_call_enabled', s.campfire_call_enabled,
      'campfire_call_ping', s.campfire_call_ping,
      -- 20261121090000_shift_quest_away: the come-back DM and the return card.
      'away_enabled', s.away_enabled,
      -- 20261130120000_shift_quest_social: who review posts ping, and when the daily posts go.
      -- Whether it is set, never the id: the website's status passes every key but *_channel_id through.
      'reviewer_role_set', s.reviewer_role_id IS NOT NULL,
      'daily_hour', s.daily_hour,
      'review_overdue_hour', s.review_overdue_hour,
      -- 20261130140000_shift_quest_update_round: booking on the island and the bot's round.
      'update_round_enabled', s.update_round_enabled,
      'update_round_time', to_char(s.update_round_time, 'HH24:MI')
    ),
    'live', jsonb_build_object(
      'awards', public.shift_quest__awards_live(),
      'redemption', public.shift_quest__redemption_live()
    ),
    'blockers', public.shift_quest__blockers(),
    'rules', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('key', key, 'version', version, 'amount', amount,
                                          'cap', cap_per_member, 'team_allocation', team_allocation) ORDER BY key)
      FROM public.shift_quest_reward_rules WHERE status = 'published'
    ), '[]'::jsonb),
    'staff', jsonb_build_object(
      'admin', (SELECT count(*) FROM public.shift_quest_members WHERE 'admin' = ANY (roles)),
      'reviewer', (SELECT count(*) FROM public.shift_quest_members WHERE 'reviewer' = ANY (roles)),
      'fulfillment', (SELECT count(*) FROM public.shift_quest_members WHERE 'fulfillment' = ANY (roles))
    ),
    'outbox', jsonb_build_object(
      'pending', (SELECT count(*) FROM public.shift_quest_outbox WHERE status IN ('pending', 'sending')),
      'blocked', (SELECT count(*) FROM public.shift_quest_outbox WHERE status = 'blocked'),
      'failed', (SELECT count(*) FROM public.shift_quest_outbox WHERE status = 'failed')
    ),
    'data_requests_open', (SELECT count(*) FROM public.shift_quest_data_requests WHERE status = 'open')
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Privileges, per function (no grant loop here)
-- ---------------------------------------------------------------------------

-- Helpers: no login runs them, service_role included. Supabase's default
-- privileges grant every new function to anon, authenticated and
-- service_role, and Postgres to PUBLIC: take those back. The replaced
-- helpers (shift_quest__visited_on, __island_turnout, __daily_island) are
-- re-asserted too, so a fresh apply and a re-apply end the same.
REVOKE ALL ON FUNCTION
  public.shift_quest__update_at(date, text),
  public.shift_quest__update_day_on(date),
  public.shift_quest__update_open_day(timestamptz),
  public.shift_quest__update_booked(date),
  public.shift_quest__update_count(date),
  public.shift_quest__update_may_book(uuid),
  public.shift_quest__update_state(uuid, timestamptz),
  public.shift_quest__update_due(date, timestamptz),
  public.shift_quest__update_today(timestamptz),
  public.shift_quest__update_claim(date, text, timestamptz),
  public.shift_quest__update_attend(date, text[], timestamptz),
  public.shift_quest__visited_on(uuid, date),
  public.shift_quest__island_turnout(date),
  public.shift_quest__daily_island(date)
FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;

-- The website's only: the state, booking and cancelling.
REVOKE ALL ON FUNCTION
  public.shift_quest_update_round(text),
  public.shift_quest_update_book(text, date),
  public.shift_quest_update_cancel(text, date)
FROM PUBLIC, anon, authenticated, shift_quest_bot;
GRANT EXECUTE ON FUNCTION
  public.shift_quest_update_round(text),
  public.shift_quest_update_book(text, date),
  public.shift_quest_update_cancel(text, date)
TO service_role;

-- The bot's only: tonight's round, its message ledger and the attendance.
REVOKE ALL ON FUNCTION
  public.shift_quest_update_today(),
  public.shift_quest_update_claim(date, text),
  public.shift_quest_update_mark(date, text, text),
  public.shift_quest_update_attended(date, text[])
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.shift_quest_update_today(),
  public.shift_quest_update_claim(date, text),
  public.shift_quest_update_mark(date, text, text),
  public.shift_quest_update_attended(date, text[])
TO service_role, shift_quest_bot;

-- shift_quest__set_feature and shift_quest_admin_status keep the grants they
-- already have: CREATE OR REPLACE leaves them as they are.

-- Skipped where the web role does not exist (it is made by 20261111090900_shift_quests_board).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shift_quest_web') THEN
    REVOKE ALL ON FUNCTION
      public.shift_quest__update_at(date, text),
      public.shift_quest__update_day_on(date),
      public.shift_quest__update_open_day(timestamptz),
      public.shift_quest__update_booked(date),
      public.shift_quest__update_count(date),
      public.shift_quest__update_may_book(uuid),
      public.shift_quest__update_state(uuid, timestamptz),
      public.shift_quest__update_due(date, timestamptz),
      public.shift_quest__update_today(timestamptz),
      public.shift_quest__update_claim(date, text, timestamptz),
      public.shift_quest__update_attend(date, text[], timestamptz),
      public.shift_quest__visited_on(uuid, date),
      public.shift_quest__island_turnout(date),
      public.shift_quest__daily_island(date),
      public.shift_quest_update_today(),
      public.shift_quest_update_claim(date, text),
      public.shift_quest_update_mark(date, text, text),
      public.shift_quest_update_attended(date, text[])
    FROM shift_quest_web;
    GRANT EXECUTE ON FUNCTION
      public.shift_quest_update_round(text),
      public.shift_quest_update_book(text, date),
      public.shift_quest_update_cancel(text, date)
    TO shift_quest_web;
  END IF;
END;
$$;
