-- Elemental board usage for staff (Big, 2026-12-05: "where is the admin view on
-- this?"). /admin/hackathon/elemental/usage shows who is editing now, which
-- teams are quiet, and day by day history, so mentors can nudge quiet teams
-- before the 10 Dec hand-in.
--
-- Two read-only functions, executable by service_role only (the admin page
-- calls them after requireAdmin). Numbers, team ids, slots and elements only:
-- never names, Discord ids, user ids, board ids or anything a student wrote.
--
-- elemental_admin_usage(p_edition, p_from, p_now) returns one jsonb:
--   live:    editors and teams with an edit in the 10 minutes before p_now,
--            and edits per 10 minutes from Bangkok midnight to p_now.
--   teams:   every live team with a slot: slot, element, team size (its
--            students), edits today and in the last 24 hours, edits per day
--            for the 7 Bangkok days ending today (oldest first), distinct
--            editors in the last 24 hours, and the last edit's time.
--   history: one row per Bangkok day from p_from to today: edits, active
--            teams (live teams with an edit), editors, and live teams.
--
-- An edit counts exactly as in elemental_board_edit_days (migration
-- 20261205200000, the check-in rule): a whiteboard_changes row on the team's
-- own elemental_boards row (team_id set, this edition) saved by one of the
-- team's own students (elemental_members on that team, not staff, Discord id
-- -> auth.identities provider 'discord' -> user_id). Staff, mentor and bot
-- saves never count.
--
-- Cost: one pass over the window (from the earlier of p_from and today - 6 to
-- p_now, at most about 9 days of changes by Demo Day: ~25k rows a day, so
-- ~225k rows). The team boards (~130) drive idx_whiteboard_changes_board
-- (whiteboard_id, created_at DESC) range scans; the student logins (~500
-- (team, user) pairs) are built once and hash-joined, instead of one EXISTS
-- per change row; the result is folded to (team, user, 10-minute bucket) at
-- once (a MATERIALIZED CTE), so every later step reads a few thousand rows,
-- not the raw changes. One statement, no temp tables, so it stays STABLE.
--
-- elemental_admin_db_health() returns the connection numbers the bot watchdog
-- reads (elemental_bot_db_health, migration 20261205090000), which only the bot
-- may call: connections, max_connections, active, stuck (over 30 seconds),
-- lock_waits, and when Postgres started. Numbers only.
--
-- Additive and idempotent (CREATE OR REPLACE, no tables). SECURITY DEFINER
-- with a pinned search_path so service_role can read auth.identities and
-- pg_stat_activity through them.

CREATE OR REPLACE FUNCTION public.elemental_admin_usage(
  p_edition text,
  p_from date DEFAULT NULL,
  p_now timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := coalesce(p_now, now());
  v_today date := (v_now AT TIME ZONE 'Asia/Bangkok')::date;
  v_from date := least(coalesce(p_from, v_today), v_today);
  v_scan_from date := least(v_from, v_today - 6);
  v_scan_start timestamptz := v_scan_from::timestamp AT TIME ZONE 'Asia/Bangkok';
  v_day_start timestamptz := v_today::timestamp AT TIME ZONE 'Asia/Bangkok';
  v_live_from timestamptz := v_now - interval '10 minutes';
  v_day_from timestamptz := v_now - interval '24 hours';
  v_buckets integer := floor(extract(epoch FROM (v_now - v_day_start)) / 600)::integer + 1;
BEGIN
  RETURN (
  WITH boards AS (
    SELECT b.team_id, b.board_id FROM public.elemental_boards b
    WHERE b.edition = p_edition AND b.team_id IS NOT NULL
  ), students AS (
    SELECT DISTINCT m.team_id, i.user_id
    FROM public.elemental_members m
    JOIN auth.identities i ON i.provider = 'discord' AND i.provider_id = m.discord_user_id
    WHERE m.edition = p_edition AND m.team_id IS NOT NULL AND NOT m.is_staff
  ), edits AS MATERIALIZED (
    -- Folded to (team, user, 10-minute bucket) right away: everything below reads these few thousand rows.
    -- Bangkok is UTC+7 (no daylight saving), a whole number of 10 minutes, so UTC buckets are Bangkok buckets,
    -- and no bucket spans a Bangkok midnight.
    SELECT b.team_id, c.user_id,
      to_timestamp(floor(extract(epoch FROM c.created_at) / 600) * 600) AS bucket,
      count(*)::integer AS edits, max(c.created_at) AS last_at
    FROM boards b
    JOIN public.whiteboard_changes c
      ON c.whiteboard_id = b.board_id AND c.created_at >= v_scan_start AND c.created_at <= v_now
    JOIN students s ON s.team_id = b.team_id AND s.user_id = c.user_id
    GROUP BY 1, 2, 3
  ), live_teams AS MATERIALIZED (
    SELECT t.id, t.slot, t.element FROM public.elemental_teams t
    WHERE t.edition = p_edition AND public.elemental__is_live(t.status) AND t.slot IS NOT NULL
  ), sizes AS (
    SELECT m.team_id, count(*)::integer AS n FROM public.elemental_members m
    WHERE m.edition = p_edition AND NOT m.is_staff AND m.team_id IS NOT NULL GROUP BY 1
  ), per AS (
    SELECT e.team_id,
      sum(e.edits) FILTER (WHERE e.bucket >= v_day_start)::integer AS today,
      -- 24 hours by each 10-minute bucket's latest edit: at most 10 minutes of edge, fine for a nudge list.
      sum(e.edits) FILTER (WHERE e.last_at > v_day_from)::integer AS day24,
      count(DISTINCT e.user_id) FILTER (WHERE e.last_at > v_day_from)::integer AS editors24,
      max(e.last_at) AS last_at
    FROM edits e GROUP BY 1
  ), team_days AS MATERIALIZED (
    SELECT e.team_id, (e.bucket AT TIME ZONE 'Asia/Bangkok')::date AS day, sum(e.edits)::integer AS n
    FROM edits e WHERE e.bucket >= v_day_start - interval '6 days' GROUP BY 1, 2
  ), team_spark AS MATERIALIZED (
    -- Built once for all teams (one hash join), not one subquery per team.
    SELECT l.id AS team_id, jsonb_agg(coalesce(d.n, 0) ORDER BY g.k) AS days_7
    FROM live_teams l
    CROSS JOIN generate_series(0, 6) AS g(k)
    LEFT JOIN team_days d ON d.team_id = l.id AND d.day = v_today - 6 + g.k
    GROUP BY l.id
  ), days AS (
    SELECT (e.bucket AT TIME ZONE 'Asia/Bangkok')::date AS day,
      sum(e.edits)::integer AS edits,
      count(DISTINCT e.team_id) FILTER (WHERE e.team_id IN (SELECT id FROM live_teams))::integer AS active,
      count(DISTINCT e.user_id)::integer AS editors
    FROM edits e GROUP BY 1
  ), today_buckets AS (
    SELECT floor(extract(epoch FROM (e.bucket - v_day_start)) / 600)::integer AS i, sum(e.edits)::integer AS n
    FROM edits e WHERE e.bucket >= v_day_start GROUP BY 1
  )
  SELECT jsonb_build_object(
    'edition', p_edition,
    'today', to_char(v_today, 'YYYY-MM-DD'),
    'now', v_now,
    'live', jsonb_build_object(
      -- last_at is the bucket's latest edit, so "> 10 minutes ago" is exact.
      'editors_10m', (SELECT count(DISTINCT user_id) FROM edits WHERE last_at > v_live_from),
      'teams_10m', (SELECT count(DISTINCT team_id) FROM edits WHERE last_at > v_live_from),
      'buckets_today', (
        SELECT jsonb_agg(coalesce(tb.n, 0) ORDER BY g.i)
        FROM generate_series(0, v_buckets - 1) AS g(i)
        LEFT JOIN today_buckets tb ON tb.i = g.i)),
    'teams', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
          'team_id', l.id,
          'slot', l.slot,
          'element', l.element,
          'team_size', coalesce(s.n, 0),
          'edits_today', coalesce(p.today, 0),
          'edits_24h', coalesce(p.day24, 0),
          'editors_24h', coalesce(p.editors24, 0),
          'last_edit_at', p.last_at,
          'days_7', sp.days_7
        ) ORDER BY l.slot), '[]'::jsonb)
      FROM live_teams l
      LEFT JOIN sizes s ON s.team_id = l.id
      LEFT JOIN per p ON p.team_id = l.id
      LEFT JOIN team_spark sp ON sp.team_id = l.id),
    'history', (
      SELECT jsonb_agg(jsonb_build_object(
          'day', to_char(v_from + g.k, 'YYYY-MM-DD'),
          'edits', coalesce(d.edits, 0),
          'active_teams', coalesce(d.active, 0),
          'editors', coalesce(d.editors, 0),
          'live_teams', (SELECT count(*) FROM live_teams)
        ) ORDER BY g.k)
      FROM generate_series(0, v_today - v_from) AS g(k)
      LEFT JOIN days d ON d.day = v_from + g.k)
  ));
END;
$$;

REVOKE ALL ON FUNCTION public.elemental_admin_usage(text, date, timestamptz) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_admin_usage(text, date, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.elemental_admin_db_health()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'connections', (SELECT count(*) FROM pg_stat_activity),
    'max_connections', current_setting('max_connections')::int,
    'active', (SELECT count(*) FROM pg_stat_activity WHERE backend_type = 'client backend' AND state = 'active'),
    'stuck', (SELECT count(*) FROM pg_stat_activity
              WHERE backend_type = 'client backend' AND state = 'active' AND now() - query_start > interval '30 seconds'),
    'lock_waits', (SELECT count(*) FROM pg_locks WHERE NOT granted),
    'started_at', pg_postmaster_start_time()
  );
$$;

REVOKE ALL ON FUNCTION public.elemental_admin_db_health() FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_admin_db_health() TO service_role;
