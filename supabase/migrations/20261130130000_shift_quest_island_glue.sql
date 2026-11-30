-- SHIFT High Island one-more-week build: glue between the three lanes of
-- 2026-11-30 (data 20261130100000, builds 20261130110000, social
-- 20261130120000). Each lane was written on its own branch and left a hook or
-- a stand-in for another lane's function. Now that all three apply in order,
-- this file points the hooks at the real thing. Nothing here adds a table, a
-- grant or a web entry point.
--
--   * shift_quest__visited_on(member, day): the social lane's hook (created
--     there only when missing, answering false). Now true when the member has
--     a row in shift_quest_island_opens (the data lane's daily open record)
--     for that Bangkok day. Effect: a student who opened the island today
--     counts as active today, so the daily fact DM skips them.
--   * shift_quest__lanterns(day): the social lane's hook (answering null).
--     Now the data lane's lantern turnout for the season week containing that
--     day, shift_quest__island_turnout(day), as {lit, target} (target 32).
--     Null without an active season, as before (the DM then says how many
--     students were active today).
--   * shift_quest__line_day_list(member): new helper, the distinct Bangkok
--     days with a daily line (a journal note with at least 10 characters of
--     learned text, the roots rule). The single place that rule lives for the
--     two counts below.
--   * shift_quest__line_days(member): the data lane's all-time count. Same
--     signature, same meaning (every day ever), now counted over
--     shift_quest__line_day_list.
--   * shift_quest__build_line_days(member, from, to): the builds lane's
--     stand-in. Same signature its callers use; now counts
--     shift_quest__line_day_list inside [from, to]. Its caller passes the
--     active season's bounds, so earned pieces stay season-bound while
--     line_days stays all-time.
--
-- Helpers only (double underscore): no login runs them, service_role
-- included. Privileges re-asserted below so a fresh apply and a re-apply end
-- the same. CREATE OR REPLACE keeps each existing function's privileges.
--
-- Prod-first apply: additive and idempotent (CREATE OR REPLACE only, same
-- signatures and return types). Needs 20261130100000, 20261130110000 and
-- 20261130120000 applied first.

/**
 * Hook (20261130120000), filled: true when the member opened the island on
 * that Bangkok day (a shift_quest_island_opens row, 20261130100000).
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
  );
$$;

COMMENT ON FUNCTION public.shift_quest__visited_on(uuid, date) IS
  'True when the member opened the island on that Bangkok day (shift_quest_island_opens). Glue 20261130130000.';

/**
 * Hook (20261130120000), filled: the lanterns on that Bangkok day, from the
 * data lane's turnout for the season week containing it. {lit, target}, or
 * null without an active season.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__lanterns(p_day date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN t IS NULL THEN NULL
    ELSE jsonb_build_object('lit', (t ->> 'count')::integer, 'target', (t ->> 'target')::integer)
  END
  FROM (SELECT public.shift_quest__island_turnout(p_day) AS t) x;
$$;

COMMENT ON FUNCTION public.shift_quest__lanterns(date) IS
  'The island lanterns {lit, target} for the season week containing that Bangkok day (shift_quest__island_turnout), or null. Glue 20261130130000.';

/**
 * The distinct Bangkok days on which the member wrote a daily line: a journal
 * note whose learned text has at least 10 characters (the roots rule). Every
 * day ever; callers bound it.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__line_day_list(p_member uuid)
RETURNS SETOF date
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT (e.created_at AT TIME ZONE 'Asia/Bangkok')::date
  FROM public.shift_quest_progress e
  WHERE e.member_id = p_member
    AND e.kind = 'note'
    AND char_length(COALESCE(e.learned, '')) >= 10;
$$;

/** All-time count of daily-line days (20261130100000's meaning, unchanged). */
CREATE OR REPLACE FUNCTION public.shift_quest__line_days(p_member uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer FROM public.shift_quest__line_day_list(p_member);
$$;

/**
 * Daily-line days in [p_from, p_to] (Bangkok), for the plot's earned pieces;
 * the caller passes the active season's bounds. 0 when either bound is null.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__build_line_days(p_member uuid, p_from date, p_to date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM public.shift_quest__line_day_list(p_member) d
  WHERE p_from IS NOT NULL AND p_to IS NOT NULL
    AND d BETWEEN p_from AND p_to;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: helpers, nobody's grant
-- ---------------------------------------------------------------------------

REVOKE ALL ON FUNCTION
  public.shift_quest__visited_on(uuid, date),
  public.shift_quest__lanterns(date),
  public.shift_quest__line_day_list(uuid),
  public.shift_quest__line_days(uuid),
  public.shift_quest__build_line_days(uuid, date, date)
FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shift_quest_web') THEN
    REVOKE ALL ON FUNCTION
      public.shift_quest__visited_on(uuid, date),
      public.shift_quest__lanterns(date),
      public.shift_quest__line_day_list(uuid),
      public.shift_quest__line_days(uuid),
      public.shift_quest__build_line_days(uuid, date, date)
    FROM shift_quest_web;
  END IF;
END;
$$;
