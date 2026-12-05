-- Elemental database watchdog (20261205090000): numbers only, for the bot alone.

DO $$
DECLARE
  v jsonb := public.elemental_bot_db_health();
BEGIN
  ASSERT (v ->> 'connections')::int >= 1, 'counts this session: ' || v::text;
  ASSERT (v ->> 'max_connections')::int = current_setting('max_connections')::int, 'max connections';
  ASSERT (v ->> 'active')::int >= 1 AND (v ->> 'stuck')::int = 0 AND (v ->> 'lock_waits')::int >= 0, 'activity';
  ASSERT (v ->> 'biggest_board_kb')::int >= 0, 'board size';
  ASSERT (v ->> 'started_at')::timestamptz <= now(), 'start time';
  -- The CI Postgres has no pg_stat_statements: the save numbers are null, not an error.
  ASSERT to_regclass('extensions.pg_stat_statements') IS NOT NULL OR (v -> 'saves' = 'null'::jsonb AND v -> 'save_ms' = 'null'::jsonb),
    'saves null without pg_stat_statements: ' || v::text;
  -- Numbers only: no query text, users or ids.
  ASSERT (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(v) k)
    = ARRAY['active', 'biggest_board_kb', 'connections', 'lock_waits', 'max_connections', 'save_ms', 'saves', 'started_at', 'stuck'],
    'keys: ' || v::text;
END $$;

DO $$
BEGIN
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_db_health()', 'EXECUTE'), 'bot may read it';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_db_health()', 'EXECUTE'), 'anon may not';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_db_health()', 'EXECUTE'), 'signed-in users may not';
END $$;
