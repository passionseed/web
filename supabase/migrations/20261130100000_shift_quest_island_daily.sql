-- SHIFT High Island: measure who opens the island, and give a daily reason to come back.
--
-- Season 1 one-more-week build (2026-11-30 to 2026-12-06). The target is
-- "8 of 16 students open the Island on 4+ of 7 days", and nothing recorded an
-- open, so it could not be measured. This file adds, website-only:
--
--   * shift_quest_island_opens: one row per member per Bangkok day they loaded
--     /shift/island (first_at, and src: 'home', 'reminder' or 'link' from the
--     page's ?src=, else null). RLS on, no policies, no grant but
--     service_role's: reached only through the functions below. No text, no
--     device, no IP: a member id and a date.
--   * shift_quest_island_open(actor, src): the page records today's open for
--     the signed-in, onboarded caller (the website calls it after the
--     response, never blocking the page). Idempotent per Bangkok day: the
--     first open's time and src stay. Returns true for the day's first open.
--   * shift_quest_island_daily(actor): {line_today, line_days, turnout}. The
--     caller's own daily line state, and the island's turnout for the lanterns
--     (counts only, see below). STABLE, writes nothing.
--   * shift_quest_day_gift(actor): after a daily line, the team's gift for the
--     day: one per project per Bangkok day (source 'day:<YYYY-MM-DD>') through
--     shift_quest__gift_create, the same picker as the quest gifts (pick 1 of
--     up to 3 looks). {gift: null | {id, options}, line}. A gift never changes
--     a stage: only a mentor's approval grows the tree (the 2026-11-16 rule,
--     a check-in never grows the tree, stands).
--   * shift_quest_admin_island_opens(actor, from, to): admins only. Per
--     Bangkok day, how many students opened the island and how many wrote a
--     daily line, and how many students opened it (or wrote) on 4 or more
--     days in the range. Counts only, never a member or a name.
--
-- What counts as a daily line: a journal note (shift_quest_progress, kind
-- 'note') whose learned text has at least 10 characters, the roots rule
-- (20261113090000). The student's first one of the Bangkok day is the day's
-- line. Who counts: onboarded, not erased, and no application role. Staff
-- (reviewer, admin, fulfillment) are never counted anywhere in this file.
--
-- Turnout (the lanterns): student-days with a daily line in the active
-- season's current week. Weeks are counted back from demo day: on demo day and
-- the 6 days before it, then the 7 before those, and so on (clipped to the
-- season's start; after demo day, the 7 days ending today). Target 32: 8
-- students on 4 days each. {count, students, target, from, to}; null without
-- an active season.
--
-- Helpers (double underscore, nobody's grant): shift_quest__line_days(member)
-- is the reusable count of distinct Bangkok days with a daily line, for other
-- island rules (the plot build pieces call it); shift_quest__island_turnout
-- and shift_quest__island_opens_totals hold the two reads, so a maintainer can
-- read the totals with plain SQL.
--
-- The schema version is not raised: the website reads these functions softly
-- (a missing function means no lanterns change, no gift, no open recorded) and
-- other branches of the same week raise it.
--
-- Grants: the website's only (never the bot's). Mirrored in
-- supabase/tests/shift_quests/run-local.sh (web_allow and web_only),
-- db_rules.ts, web_board.ts, web_canvas.ts and
-- docs/runbooks/shift-high-island-checks.sql.
--
-- Prod-first apply: additive and idempotent (CREATE TABLE / INDEX IF NOT
-- EXISTS, CREATE OR REPLACE, grants re-asserted). No existing function or
-- table changes.

-- ---------------------------------------------------------------------------
-- Opens
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.shift_quest_island_opens (
  member_id uuid NOT NULL REFERENCES public.shift_quest_members(id) ON DELETE CASCADE,
  bangkok_day date NOT NULL,
  first_at timestamptz NOT NULL DEFAULT now(),
  src text NULL CHECK (src IS NULL OR src IN ('home', 'reminder', 'link')),
  PRIMARY KEY (member_id, bangkok_day)
);

CREATE INDEX IF NOT EXISTS shift_quest_island_opens_day
  ON public.shift_quest_island_opens (bangkok_day);

COMMENT ON TABLE public.shift_quest_island_opens IS
  'SHIFT Island opens: one row per member per Bangkok day the island page loaded. No text, device or IP.';

ALTER TABLE public.shift_quest_island_opens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shift_quest_island_opens FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.shift_quest_island_opens TO service_role;

-- Daily lines over a date range, without reading every member's journal.
CREATE INDEX IF NOT EXISTS shift_quest_progress_note_at
  ON public.shift_quest_progress (created_at)
  WHERE kind = 'note';

/**
 * Today's open for the signed-in caller (a student who finished /start; staff
 * are recorded too and left out of every count). src is kept only when it is
 * 'home', 'reminder' or 'link'. The day's first open wins: a later open the
 * same day changes nothing. Returns true when this was the day's first open.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_island_open(p_actor text, p_src text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__student(p_actor);
BEGIN
  INSERT INTO public.shift_quest_island_opens (member_id, bangkok_day, src)
  VALUES (
    v_member.id,
    public.shift_quest__bkk_today(),
    CASE WHEN p_src IN ('home', 'reminder', 'link') THEN p_src END
  )
  ON CONFLICT (member_id, bangkok_day) DO NOTHING;
  RETURN FOUND;
END;
$$;

-- ---------------------------------------------------------------------------
-- Daily lines
-- ---------------------------------------------------------------------------

/**
 * Reusable: the number of distinct Bangkok days on which the member wrote a
 * daily line (a journal note with at least 10 characters of learned text, the
 * roots rule). Every day ever, not only this season. 0 for an unknown member.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__line_days(p_member uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(DISTINCT (e.created_at AT TIME ZONE 'Asia/Bangkok')::date)::integer
  FROM public.shift_quest_progress e
  WHERE e.member_id = p_member
    AND e.kind = 'note'
    AND char_length(COALESCE(e.learned, '')) >= 10;
$$;

/**
 * The lanterns' turnout on the given Bangkok day: student-days with a daily
 * line in the active season's current week (see the header), target 32.
 * {count, students, target, from, to}, or null without an active season.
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
    SELECT DISTINCT e.member_id, (e.created_at AT TIME ZONE 'Asia/Bangkok')::date AS day
    FROM public.shift_quest_progress e
    JOIN public.shift_quest_members m ON m.id = e.member_id
    WHERE e.kind = 'note'
      AND char_length(COALESCE(e.learned, '')) >= 10
      AND e.created_at >= public.shift_quest__bkk_start(v_from)
      AND e.created_at < public.shift_quest__bkk_start(v_to + 1)
      AND m.erased_at IS NULL
      AND m.onboarded_at IS NOT NULL
      AND cardinality(m.roles) = 0
  ) x;

  RETURN jsonb_build_object(
    'count', v_count, 'students', v_students, 'target', 32,
    'from', to_char(v_from, 'YYYY-MM-DD'), 'to', to_char(v_to, 'YYYY-MM-DD')
  );
END;
$$;

/**
 * The island page's daily read: line_today (the caller wrote a daily line
 * today), line_days (shift_quest__line_days) and turnout (the lanterns, counts
 * only; null without an active season). Same gate as
 * shift_quest_island_visitors: a null or unknown actor, or one who has not
 * finished /start and holds no role, is 'sq:not_started'.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_island_daily(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
  v_today date := public.shift_quest__bkk_today();
BEGIN
  IF v_member.onboarded_at IS NULL AND cardinality(v_member.roles) = 0 THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;

  RETURN jsonb_build_object(
    'line_today', EXISTS (
      SELECT 1 FROM public.shift_quest_progress e
      WHERE e.member_id = v_member.id
        AND e.kind = 'note'
        AND char_length(COALESCE(e.learned, '')) >= 10
        AND e.created_at >= public.shift_quest__bkk_start(v_today)
    ),
    'line_days', public.shift_quest__line_days(v_member.id),
    'turnout', public.shift_quest__island_turnout(v_today)
  );
END;
$$;

/**
 * After a daily line: the team's gift for today, at most one per project per
 * Bangkok day (source day:<YYYY-MM-DD>; the first teammate's line of the day
 * earns it). {gift: null | {id, options}, line}: line says whether the caller
 * has a daily line today; gift is null without one, without a project, when
 * today's gift was already given, or when the team owns every look. Never
 * changes a stage. Raises only 'sq:not_started'.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_day_gift(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__student(p_actor);
  v_project uuid := public.shift_quest__current_project(v_member);
  v_today date := public.shift_quest__bkk_today();
  v_line boolean;
BEGIN
  v_line := EXISTS (
    SELECT 1 FROM public.shift_quest_progress e
    WHERE e.member_id = v_member.id
      AND e.kind = 'note'
      AND char_length(COALESCE(e.learned, '')) >= 10
      AND e.created_at >= public.shift_quest__bkk_start(v_today)
  );
  IF NOT v_line OR v_project IS NULL THEN
    RETURN jsonb_build_object('gift', NULL, 'line', v_line);
  END IF;
  RETURN jsonb_build_object(
    'gift', public.shift_quest__gift_create(v_project, v_member.id, 'day:' || to_char(v_today, 'YYYY-MM-DD')),
    'line', true
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Admin totals
-- ---------------------------------------------------------------------------

/**
 * Opens and daily lines per Bangkok day from p_from to p_to (inclusive), for
 * students only (onboarded, not erased, no application role):
 * {from, to, students, opened_any, opened_4plus, wrote_4plus,
 *  days: [{day, opened, wrote}]}. Counts only. No caller check: the admin
 * function below and a maintainer's SQL call it.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__island_opens_totals(p_from date, p_to date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH students AS (
    SELECT m.id FROM public.shift_quest_members m
    WHERE m.erased_at IS NULL AND m.onboarded_at IS NOT NULL AND cardinality(m.roles) = 0
  ),
  opens AS (
    SELECT o.member_id, o.bangkok_day AS day
    FROM public.shift_quest_island_opens o
    JOIN students s ON s.id = o.member_id
    WHERE o.bangkok_day BETWEEN p_from AND p_to
  ),
  lines AS (
    SELECT DISTINCT e.member_id, (e.created_at AT TIME ZONE 'Asia/Bangkok')::date AS day
    FROM public.shift_quest_progress e
    JOIN students s ON s.id = e.member_id
    WHERE e.kind = 'note'
      AND char_length(COALESCE(e.learned, '')) >= 10
      AND e.created_at >= public.shift_quest__bkk_start(p_from)
      AND e.created_at < public.shift_quest__bkk_start(p_to + 1)
  ),
  days AS (
    SELECT d::date AS day FROM generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') AS d
  ),
  opened AS (SELECT member_id, count(*) AS n FROM opens GROUP BY member_id),
  wrote AS (SELECT member_id, count(*) AS n FROM lines GROUP BY member_id)
  SELECT jsonb_build_object(
    'from', to_char(p_from, 'YYYY-MM-DD'),
    'to', to_char(p_to, 'YYYY-MM-DD'),
    'students', (SELECT count(*) FROM students)::integer,
    'opened_any', (SELECT count(*) FROM opened)::integer,
    'opened_4plus', (SELECT count(*) FROM opened WHERE n >= 4)::integer,
    'wrote_4plus', (SELECT count(*) FROM wrote WHERE n >= 4)::integer,
    'days', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'day', to_char(d.day, 'YYYY-MM-DD'),
        'opened', (SELECT count(*) FROM opens o WHERE o.day = d.day)::integer,
        'wrote', (SELECT count(*) FROM lines l WHERE l.day = d.day)::integer
      ) ORDER BY d.day)
      FROM days d
    ), '[]'::jsonb)
  );
$$;

/**
 * Admins only: shift_quest__island_opens_totals for a range of Bangkok days.
 * A null p_to is today; a null p_from is 6 days before p_to (7 days). Refuses
 * 'sq:not_authorized' for anyone but an admin, and 'sq:bad_input' for a range
 * that runs backwards or is longer than 92 days.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_admin_island_opens(p_actor text, p_from date, p_to date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me public.shift_quest_members := public.shift_quest__staff(p_actor, ARRAY['admin']);
  v_to date := COALESCE(p_to, public.shift_quest__bkk_today());
  v_from date := COALESCE(p_from, COALESCE(p_to, public.shift_quest__bkk_today()) - 6);
BEGIN
  IF v_from > v_to OR v_to - v_from > 91 THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  RETURN public.shift_quest__island_opens_totals(v_from, v_to);
END;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

-- Helpers: only the definer functions above call them (and the build pieces'
-- functions call shift_quest__line_days). Supabase's default privileges grant
-- every new function to anon, authenticated and service_role, and Postgres to
-- PUBLIC: take all of that back.
REVOKE ALL ON FUNCTION public.shift_quest__line_days(uuid)
  FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;
REVOKE ALL ON FUNCTION public.shift_quest__island_turnout(date)
  FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;
REVOKE ALL ON FUNCTION public.shift_quest__island_opens_totals(date, date)
  FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;

-- Entry points: the website's only.
REVOKE ALL ON FUNCTION public.shift_quest_island_open(text, text) FROM PUBLIC, anon, authenticated, shift_quest_bot;
REVOKE ALL ON FUNCTION public.shift_quest_island_daily(text) FROM PUBLIC, anon, authenticated, shift_quest_bot;
REVOKE ALL ON FUNCTION public.shift_quest_day_gift(text) FROM PUBLIC, anon, authenticated, shift_quest_bot;
REVOKE ALL ON FUNCTION public.shift_quest_admin_island_opens(text, date, date)
  FROM PUBLIC, anon, authenticated, shift_quest_bot;
GRANT EXECUTE ON FUNCTION public.shift_quest_island_open(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.shift_quest_island_daily(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.shift_quest_day_gift(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.shift_quest_admin_island_opens(text, date, date) TO service_role;

-- Skipped where the web role does not exist (it is made by
-- 20261111090900_shift_quests_board).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shift_quest_web') THEN
    GRANT EXECUTE ON FUNCTION public.shift_quest_island_open(text, text) TO shift_quest_web;
    GRANT EXECUTE ON FUNCTION public.shift_quest_island_daily(text) TO shift_quest_web;
    GRANT EXECUTE ON FUNCTION public.shift_quest_day_gift(text) TO shift_quest_web;
    GRANT EXECUTE ON FUNCTION public.shift_quest_admin_island_opens(text, date, date) TO shift_quest_web;
  END IF;
END;
$$;
