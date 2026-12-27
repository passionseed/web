-- Elemental database watchdog (Big, 2026-12-05): on 4 Dec prod Postgres stalled
-- from about 21:50 to 22:30 and nobody was told until calls timed out. The
-- Elemental bot now reads this once a minute (bot/src/elemental/dbWatch.ts) and
-- posts to the staff channel when the database is near its limits.
--
-- elemental_bot_db_health() returns numbers only: connections, running and
-- stuck queries, lock waits, whiteboard saves so far (their count and total
-- time, from pg_stat_statements since the last restart), the largest board
-- saved in the last hour, and when Postgres started. Never query text, users,
-- board ids or anything a student wrote.
--
-- Additive and idempotent: one new function (CREATE OR REPLACE), executable by
-- the elemental_bot login only. SECURITY DEFINER because elemental_bot can't
-- read other sessions or pg_stat_statements itself. Where pg_stat_statements
-- is missing (the CI Postgres), the save numbers are null.

CREATE OR REPLACE FUNCTION public.elemental_bot_db_health()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_saves bigint;
  v_save_ms bigint;
BEGIN
  -- Whiteboard saves: the merge RPC, called by the web's save route. track = top,
  -- so this function's own query never counts.
  IF to_regclass('extensions.pg_stat_statements') IS NOT NULL THEN
    EXECUTE $q$
      SELECT coalesce(sum(calls), 0)::bigint, coalesce(round(sum(total_exec_time)), 0)::bigint
      FROM extensions.pg_stat_statements
      WHERE query LIKE '%whiteboard_merge_elements%'
    $q$ INTO v_saves, v_save_ms;
  END IF;

  RETURN jsonb_build_object(
    'connections', (SELECT count(*) FROM pg_stat_activity),
    'max_connections', current_setting('max_connections')::int,
    'active', (SELECT count(*) FROM pg_stat_activity WHERE backend_type = 'client backend' AND state = 'active'),
    'stuck', (SELECT count(*) FROM pg_stat_activity
              WHERE backend_type = 'client backend' AND state = 'active' AND now() - query_start > interval '30 seconds'),
    'lock_waits', (SELECT count(*) FROM pg_locks WHERE NOT granted),
    'saves', v_saves,
    'save_ms', v_save_ms,
    -- Stored (compressed) size, read from the row without unpacking it.
    'biggest_board_kb', (SELECT coalesce(max(pg_column_size(elements)), 0) / 1024
                         FROM public.whiteboards WHERE updated_at > now() - interval '1 hour'),
    'started_at', pg_postmaster_start_time()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.elemental_bot_db_health() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_db_health() TO elemental_bot;
