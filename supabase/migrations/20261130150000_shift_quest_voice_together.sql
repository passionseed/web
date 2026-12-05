-- SHIFT High Island: time together in Discord voice counts on the island.
--
-- Founder decision, 2026-11-30: ANY time students spend talking and working
-- together in the SHIFT server's voice channels must count on the island, not
-- only the 19:10 update round (20261130140000). That day a team worked
-- together in voice on its own and nothing moved on the island. shift-voice
-- (bot/src/shift/voice.ts, shift_voice_spans) records only while a SHIFT
-- cohort round is in session, so it never saw them. The update round stays,
-- as one case of time together.
--
-- What is measured: while an island season is active, the bot samples the
-- gateway's voice cache of the SHIFT guild once a minute. Every channel with
-- at least 2 non-bot people in it (staff count as people, so a student with a
-- mentor counts; the AFK channel never counts) adds the elapsed time to each
-- person there. Every 5 minutes it flushes those seconds, per Bangkok day, to
-- shift_quest_voice_together_add. Only island students are stored
-- (onboarded, not erased, no staff role); any other Discord id the bot passes
-- is dropped and never written.
--
-- What is stored (minimised on purpose), and for how long:
--   * shift_quest_voice_days(member_id, day, seconds, last_at): ONE row per
--     student per Bangkok day: the total seconds they sat in a voice channel
--     with at least one other person, and when the latest flush counted them
--     (the "together right now" cue, read as "within the last 6 minutes").
--     No channel, no span, no start or end time, no co-worker, no name.
--     Rows older than 180 days are deleted on every flush. An erased
--     member's rows stay as a bare member id and numbers until then (as
--     shift_quest_island_opens does): erasure removes the Discord link, so no
--     flush can add to them, and erased members are left out of every count.
--     A deleted member's rows go with them (ON DELETE CASCADE).
--   * shift_quest_voice_flushes(batch_id, at): the ids of flushes already
--     applied, so a retried flush (a timeout after the commit) never counts
--     twice. No person. Deleted after 2 days on every flush.
--   A bot restart loses at most the last 5 minutes (it under-counts, never
--   double counts).
--
-- What counts: 15 minutes or more together in a Bangkok day is an active day
-- (shift_quest__together_day). It counts exactly like a daily line or an
-- attended update round, once per student per day whichever happened (so a
-- round attended in voice is never counted twice):
--   * shift_quest__visited_on (20261130140000, CREATE OR REPLACE): the daily
--     fact DM skips the student and shift_quest__daily_active counts the day.
--   * shift_quest__island_turnout (20261130140000, CREATE OR REPLACE): the
--     lanterns count the day.
--   * shift_quest__build_line_days (20261130130000, CREATE OR REPLACE): the
--     plot's earned pieces count the day, so time together grows the team's
--     plot. New helper shift_quest__active_day_list(member): the distinct
--     Bangkok days with a daily line, an attended round or 15+ minutes
--     together, the one place that rule lives. shift_quest__line_days (the
--     all-time count of daily-line days) keeps its meaning.
--   A tree's stage still rises only when a mentor approves a main quest.
--
-- What students see (totals only, their own team only):
--   * shift_quest_together(actor) (the website's): {today_minutes,
--     team_minutes, live}: the caller's own minutes together today, their
--     team's (the longest any active teammate on the caller's current project
--     spent together today, the caller included), and live: whether someone
--     on that team was counted in the last 6 minutes (the map's cue on the
--     team's own plot). Never who, never where, never another team.
--   * The daily fact DM (shift_quest__daily_mine, 20261130120000, CREATE OR
--     REPLACE) gains together: the team's minutes yesterday (the same team
--     rule), only when at least 1. A fact, never a question.
--
-- Safeguarding: no private channel is opened, nothing is posted, nobody is
-- told who else was in voice. The bot passes Discord ids to the database, as
-- the campfire guest's drop does; the database keeps a total per student per
-- day and nothing about the others in the room.
--
-- Grants: shift_quest_voice_together_add is the bot's only;
-- shift_quest_together the website's only; every helper nobody's. Mirrored in
-- supabase/tests/shift_quests/run-local.sh (web_only and web_allow),
-- db_rules.ts, web_board.ts, web_canvas.ts, voice_together.ts and
-- docs/runbooks/shift-high-island-checks.sql.
--
-- Prod-first apply: additive and idempotent (CREATE TABLE / INDEX IF NOT
-- EXISTS, CREATE OR REPLACE with unchanged signatures and return types for
-- replaced functions, grants re-asserted). Needs 20261130100000 to
-- 20261130140000 applied first. shift_quest_schema_version() is not changed:
-- the bot and the website treat SQLSTATE 42883 as "not yet".

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.shift_quest_voice_days (
  member_id uuid NOT NULL REFERENCES public.shift_quest_members(id) ON DELETE CASCADE,
  -- The Bangkok day the time was spent.
  day date NOT NULL,
  -- Seconds in a voice channel with at least one other person, that day.
  seconds integer NOT NULL DEFAULT 0 CHECK (seconds BETWEEN 0 AND 86400),
  -- When the latest flush counted the member (the bot's flush time).
  last_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (member_id, day)
);

CREATE INDEX IF NOT EXISTS shift_quest_voice_days_day
  ON public.shift_quest_voice_days (day);

COMMENT ON TABLE public.shift_quest_voice_days IS
  'SHIFT Island time together: one row per student per Bangkok day, total seconds in Discord voice with at least one other person. No channel, span, co-worker or name. Kept 180 days.';

CREATE TABLE IF NOT EXISTS public.shift_quest_voice_flushes (
  batch_id uuid PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.shift_quest_voice_flushes IS
  'SHIFT Island time together: flush ids already applied (a retry never counts twice). No person. Kept 2 days.';

ALTER TABLE public.shift_quest_voice_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_quest_voice_flushes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shift_quest_voice_days FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.shift_quest_voice_flushes FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.shift_quest_voice_days TO service_role;
GRANT ALL ON public.shift_quest_voice_flushes TO service_role;

-- ---------------------------------------------------------------------------
-- Helpers (double underscore: no login runs them)
-- ---------------------------------------------------------------------------

/** Seconds together that make a Bangkok day count: 15 minutes. The one place it lives. */
CREATE OR REPLACE FUNCTION public.shift_quest__together_min_seconds()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 900;
$$;

/** Whether the member spent 15 minutes or more together in voice on p_day (Bangkok). */
CREATE OR REPLACE FUNCTION public.shift_quest__together_day(p_member uuid, p_day date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.shift_quest_voice_days v
    WHERE v.member_id = p_member AND v.day = p_day
      AND v.seconds >= public.shift_quest__together_min_seconds()
  );
$$;

/**
 * The distinct Bangkok days on which the member was active the way the
 * island counts it: a daily line (a journal note with at least 10 characters
 * of learned text), an attended update round, or 15+ minutes together in
 * voice. Every day ever; callers bound it.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__active_day_list(p_member uuid)
RETURNS SETOF date
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT d FROM public.shift_quest__line_day_list(p_member) d
  UNION
  SELECT b.day FROM public.shift_quest_update_bookings b
  WHERE b.member_id = p_member AND b.attended_at IS NOT NULL
  UNION
  SELECT v.day FROM public.shift_quest_voice_days v
  WHERE v.member_id = p_member AND v.seconds >= public.shift_quest__together_min_seconds();
$$;

/**
 * The team's minutes together on p_day: the longest any active teammate on
 * the member's current project spent together in voice that day, the member
 * included (only the member, without a project). Whole minutes, rounded down.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__together_team_minutes(p_member uuid, p_day date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(max(v.seconds), 0) / 60
  FROM public.shift_quest_voice_days v
  WHERE v.day = p_day
    AND (v.member_id = p_member OR v.member_id IN (
      SELECT pm.member_id
      FROM public.shift_quest_members m
      JOIN public.shift_quest_project_members pm ON pm.project_id = m.current_project_id AND pm.status = 'active'
      WHERE m.id = p_member
    ));
$$;

/** Whether someone on the member's team (the member included) was counted together in voice in the last 6 minutes. */
CREATE OR REPLACE FUNCTION public.shift_quest__together_team_live(p_member uuid, p_now timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.shift_quest_voice_days v
    WHERE v.day = (p_now AT TIME ZONE 'Asia/Bangkok')::date
      AND v.last_at > p_now - interval '6 minutes'
      AND v.last_at <= p_now + interval '1 minute'
      AND (v.member_id = p_member OR v.member_id IN (
        SELECT pm.member_id
        FROM public.shift_quest_members m
        JOIN public.shift_quest_project_members pm ON pm.project_id = m.current_project_id AND pm.status = 'active'
        WHERE m.id = p_member
      ))
  );
$$;

/**
 * Applies one flush at p_now: p_entries is [{id, seconds}] (Discord ids and
 * whole seconds together on p_day). Once per p_batch (a retry with the same
 * id changes nothing). Only island students are written (onboarded, not
 * erased, no role); others are dropped. Only while an active season covers
 * p_day, and p_day is today or yesterday in Bangkok (a flush just after
 * midnight). At most 500 entries, each 1 to 3600 seconds (a flush covers 5
 * minutes), a day capped at 86400. Deletes flush ids older than 2 days and
 * day rows older than 180 days. Returns how many students it wrote.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__voice_add(p_batch uuid, p_day date, p_entries jsonb, p_now timestamptz)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_season public.shift_quest_seasons := public.shift_quest__active_season();
  v_today date := (p_now AT TIME ZONE 'Asia/Bangkok')::date;
  v_count integer := 0;
BEGIN
  IF p_batch IS NULL OR p_day IS NULL OR p_now IS NULL OR jsonb_typeof(p_entries) IS DISTINCT FROM 'array' THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  DELETE FROM public.shift_quest_voice_flushes WHERE at < p_now - interval '2 days';
  DELETE FROM public.shift_quest_voice_days WHERE day < v_today - 180;
  IF v_season.id IS NULL OR p_day NOT BETWEEN v_season.starts_on AND v_season.ends_on
     OR p_day NOT BETWEEN v_today - 1 AND v_today THEN
    RETURN 0;
  END IF;
  INSERT INTO public.shift_quest_voice_flushes (batch_id, at) VALUES (p_batch, p_now)
  ON CONFLICT (batch_id) DO NOTHING;
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  WITH entries AS (
    SELECT e ->> 'id' AS id, sum(LEAST(GREATEST((e ->> 'seconds')::numeric, 0), 3600))::integer AS seconds
    FROM (SELECT e FROM jsonb_array_elements(p_entries) e LIMIT 500) x
    WHERE jsonb_typeof(e -> 'seconds') = 'number' AND (e ->> 'id') ~ '^[0-9]{5,25}$'
    GROUP BY 1
  ), students AS (
    SELECT m.id AS member_id, en.seconds
    FROM entries en
    JOIN public.shift_quest_members m ON m.discord_user_id = en.id
    WHERE en.seconds > 0 AND m.erased_at IS NULL AND m.onboarded_at IS NOT NULL AND cardinality(m.roles) = 0
  )
  INSERT INTO public.shift_quest_voice_days AS v (member_id, day, seconds, last_at)
  SELECT s.member_id, p_day, LEAST(s.seconds, 86400), p_now FROM students s
  ON CONFLICT (member_id, day) DO UPDATE
  SET seconds = LEAST(v.seconds + EXCLUDED.seconds, 86400), last_at = GREATEST(v.last_at, EXCLUDED.last_at);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- The bot's and the website's
-- ---------------------------------------------------------------------------

/** The bot's flush (shift_quest__voice_add at now()). */
CREATE OR REPLACE FUNCTION public.shift_quest_voice_together_add(p_batch uuid, p_day date, p_entries jsonb)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.shift_quest__voice_add(p_batch, p_day, p_entries, now());
END;
$$;

/**
 * The caller's time together: {today_minutes, team_minutes, live} (see the
 * header). Same gate as shift_quest_island_daily: a null or unknown actor, or
 * one who has not finished /start and holds no role, is 'sq:not_started'.
 * Staff read zeros.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_together(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
  v_today date := public.shift_quest__bkk_today();
  v_staff boolean;
BEGIN
  IF v_member.onboarded_at IS NULL AND cardinality(v_member.roles) = 0 THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  v_staff := cardinality(v_member.roles) > 0;
  RETURN jsonb_build_object(
    'today_minutes', CASE WHEN v_staff THEN 0 ELSE COALESCE((
      SELECT v.seconds / 60 FROM public.shift_quest_voice_days v WHERE v.member_id = v_member.id AND v.day = v_today
    ), 0) END,
    'team_minutes', CASE WHEN v_staff THEN 0 ELSE public.shift_quest__together_team_minutes(v_member.id, v_today) END,
    'live', CASE WHEN v_staff THEN false ELSE public.shift_quest__together_team_live(v_member.id, now()) END
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Time together counts as an active day
-- ---------------------------------------------------------------------------

/** 20261130140000's body (an island open or an attended round), plus 15+ minutes together in voice that day. */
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
  ) OR public.shift_quest__together_day(p_member, p_day);
$$;

COMMENT ON FUNCTION public.shift_quest__visited_on(uuid, date) IS
  'True when the member opened the island, attended the update round, or spent 15+ minutes together in voice on that Bangkok day. 20261130150000.';

/**
 * 20261130140000's turnout, plus 15+ minutes together in voice: student-days
 * with a daily line, an attended round or time together in the active
 * season's current week (one lantern per student per day), target 32. Same
 * weeks, same shape: {count, students, target, from, to}, or null without an
 * active season.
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
    UNION
    SELECT v.member_id, v.day
    FROM public.shift_quest_voice_days v
    WHERE v.seconds >= public.shift_quest__together_min_seconds()
      AND v.day BETWEEN v_from AND v_to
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
 * 20261130130000's build-piece day count, now over shift_quest__active_day_list:
 * days in [p_from, p_to] (Bangkok) with a daily line, an attended round or 15+
 * minutes together, once per day. 0 when either bound is null.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__build_line_days(p_member uuid, p_from date, p_to date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM public.shift_quest__active_day_list(p_member) d
  WHERE p_from IS NOT NULL AND p_to IS NOT NULL
    AND d BETWEEN p_from AND p_to;
$$;

/**
 * 20261130120000's own facts for the daily DM (gift, team), plus together:
 * the team's minutes together in voice the day before p_day
 * (shift_quest__together_team_minutes), only when at least 1. Never a name.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_mine(p_member uuid, p_day date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_project uuid;
  v_team integer := 0;
  v_gift boolean := false;
  v_together integer := public.shift_quest__together_team_minutes(p_member, p_day - 1);
BEGIN
  SELECT m.current_project_id INTO v_project FROM public.shift_quest_members m WHERE m.id = p_member;
  IF v_project IS NOT NULL AND public.shift_quest__is_teammate(v_project, p_member) THEN
    v_gift := EXISTS (SELECT 1 FROM public.shift_quest_tree_gifts g WHERE g.project_id = v_project AND g.picked IS NULL);
    SELECT count(DISTINCT pm.member_id)::integer INTO v_team
    FROM public.shift_quest_project_members pm
    JOIN public.shift_quest_progress g ON g.member_id = pm.member_id
    WHERE pm.project_id = v_project AND pm.status = 'active' AND pm.member_id <> p_member
      AND g.kind = 'note'
      AND g.created_at >= public.shift_quest__bkk_start(p_day)
      AND g.created_at < public.shift_quest__bkk_start(p_day + 1);
  END IF;
  RETURN jsonb_strip_nulls(jsonb_build_object(
    'gift', CASE WHEN v_gift THEN true END,
    'team', CASE WHEN v_team > 0 THEN v_team END,
    'together', CASE WHEN v_together > 0 THEN v_together END
  ));
END;
$$;

-- ---------------------------------------------------------------------------
-- Privileges, per function (no grant loop here)
-- ---------------------------------------------------------------------------

REVOKE ALL ON FUNCTION
  public.shift_quest__together_min_seconds(),
  public.shift_quest__together_day(uuid, date),
  public.shift_quest__active_day_list(uuid),
  public.shift_quest__together_team_minutes(uuid, date),
  public.shift_quest__together_team_live(uuid, timestamptz),
  public.shift_quest__voice_add(uuid, date, jsonb, timestamptz),
  public.shift_quest__visited_on(uuid, date),
  public.shift_quest__island_turnout(date),
  public.shift_quest__build_line_days(uuid, date, date),
  public.shift_quest__daily_mine(uuid, date)
FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;

-- The bot's only: the flush.
REVOKE ALL ON FUNCTION public.shift_quest_voice_together_add(uuid, date, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shift_quest_voice_together_add(uuid, date, jsonb) TO service_role, shift_quest_bot;

-- The website's only: the read.
REVOKE ALL ON FUNCTION public.shift_quest_together(text) FROM PUBLIC, anon, authenticated, shift_quest_bot;
GRANT EXECUTE ON FUNCTION public.shift_quest_together(text) TO service_role;

-- Skipped where the web role does not exist (it is made by 20261111090900_shift_quests_board).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shift_quest_web') THEN
    REVOKE ALL ON FUNCTION
      public.shift_quest__together_min_seconds(),
      public.shift_quest__together_day(uuid, date),
      public.shift_quest__active_day_list(uuid),
      public.shift_quest__together_team_minutes(uuid, date),
      public.shift_quest__together_team_live(uuid, timestamptz),
      public.shift_quest__voice_add(uuid, date, jsonb, timestamptz),
      public.shift_quest__visited_on(uuid, date),
      public.shift_quest__island_turnout(date),
      public.shift_quest__build_line_days(uuid, date, date),
      public.shift_quest__daily_mine(uuid, date),
      public.shift_quest_voice_together_add(uuid, date, jsonb)
    FROM shift_quest_web;
    GRANT EXECUTE ON FUNCTION public.shift_quest_together(text) TO shift_quest_web;
  END IF;
END;
$$;
