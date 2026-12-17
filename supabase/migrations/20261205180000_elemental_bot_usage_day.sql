-- Elemental daily usage report (Big, 2026-12-05). After the whiteboard outage
-- on 5 Dec, 13:17-13:35 Bangkok time (Linear HAC-115), staff want to see the
-- load on the boards each day. The Elemental bot posts a chart at 22:00
-- Bangkok time (bot/src/elemental/usageReport.ts) built from this.
--
-- elemental_bot_usage_window(p_edition, p_until) counts the saves that changed
-- something (public.whiteboard_changes rows) on that edition's boards
-- (public.elemental_boards: the element boards and every team board) during
-- the 24 hours ending at p_until, from p_until - 24h (in) to p_until (out).
-- At 22:00 Bangkok time that is 22:00 the day before to 22:00 today, so no
-- hour of the day goes uncounted. It returns numbers only: the window's two
-- ends, 144 ten-minute counts from the start, the total, and how many
-- distinct people and boards saved. Never user ids, board ids, titles or
-- anything a student wrote.
--
-- Cost: it walks elemental_boards for the edition (a few hundred rows) and,
-- per board, reads its changes through idx_whiteboard_changes_board
-- (whiteboard_id, created_at DESC) with a created_at range. No new index:
-- building one would lock the table that every board save writes to.
--
-- Additive and idempotent: one new function (CREATE OR REPLACE), executable by
-- the elemental_bot login only. SECURITY DEFINER because elemental_bot can't
-- read whiteboard_changes itself.

CREATE OR REPLACE FUNCTION public.elemental_bot_usage_window(p_edition text, p_until timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_from timestamptz := p_until - interval '24 hours';
  v_buckets jsonb;
  v_changes bigint;
  v_users bigint;
  v_boards bigint;
BEGIN
  IF p_edition IS NULL OR p_until IS NULL THEN
    RAISE EXCEPTION 'elemental_bot_usage_window: edition and window end are required' USING ERRCODE = '22023';
  END IF;

  -- One pass over the window's rows: per-bucket counts plus the distinct savers and boards.
  WITH window_rows AS (
    SELECT c.whiteboard_id, c.user_id, floor(extract(epoch FROM c.created_at - v_from) / 600)::integer AS k
    FROM public.elemental_boards b
    JOIN public.whiteboard_changes c ON c.whiteboard_id = b.board_id
    WHERE b.edition = p_edition AND c.created_at >= v_from AND c.created_at < p_until
  ),
  per AS (
    SELECT k, count(*) AS cnt FROM window_rows GROUP BY k
  )
  SELECT
    (SELECT jsonb_agg(coalesce(per.cnt, 0) ORDER BY g.k) FROM generate_series(0, 143) AS g(k) LEFT JOIN per ON per.k = g.k),
    (SELECT count(*) FROM window_rows),
    (SELECT count(DISTINCT user_id) FROM window_rows),
    (SELECT count(DISTINCT whiteboard_id) FROM window_rows)
  INTO v_buckets, v_changes, v_users, v_boards;

  RETURN jsonb_build_object(
    'from', v_from,
    'until', p_until,
    'buckets', v_buckets,
    'changes', v_changes,
    -- Saves without a known saver (no updatedBy) count as changes, not people.
    'users', v_users,
    'boards', v_boards
  );
END;
$$;

REVOKE ALL ON FUNCTION public.elemental_bot_usage_window(text, timestamptz) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_usage_window(text, timestamptz) TO elemental_bot;
