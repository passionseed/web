-- Elemental staff usage page (20261206020000): elemental_admin_usage and
-- elemental_admin_db_health, numbers only, for service_role alone.
-- Made-up ids; no real people or boards.
\ir helpers.psql
SELECT pg_temp.setup();

CREATE TEMP TABLE ids (k text PRIMARY KEY, id uuid);
CREATE FUNCTION pg_temp.t(p text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM ids WHERE k = p $$;
CREATE FUNCTION pg_temp.acct(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
  SELECT ('00000000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid;
$$;
CREATE FUNCTION pg_temp.board(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
  SELECT ('00000000-0000-4000-8000-0000000002' || lpad(n::text, 2, '0'))::uuid;
$$;

-- Water (people 1-3), fire (people 4-5), and earth (people 6-7) with no board edits at all.
DO $$
BEGIN
  INSERT INTO ids VALUES ('water', (pg_temp.team('Water Lab', 'water', 1, 3) ->> 'team_id')::uuid);
  INSERT INTO ids VALUES ('fire', (pg_temp.team('Fire Lab', 'fire', 4, 5) ->> 'team_id')::uuid);
  INSERT INTO ids VALUES ('earth', (pg_temp.team('Earth Lab', 'earth', 6, 7) ->> 'team_id')::uuid);
END $$;

-- Logins: people 1, 2, 4 and staff; person 9 is on no team. 99 is the bot's seed account.
INSERT INTO auth.users (id) SELECT pg_temp.acct(n) FROM unnest(ARRAY[1, 2, 4, 9, 50, 99]) AS n;
INSERT INTO auth.identities (provider, provider_id, user_id) VALUES
  ('discord', pg_temp.uid(1), pg_temp.acct(1)),
  ('discord', pg_temp.uid(2), pg_temp.acct(2)),
  ('discord', pg_temp.uid(4), pg_temp.acct(4)),
  ('discord', pg_temp.uid(9), pg_temp.acct(9)),
  ('discord', pg_temp.staff(), pg_temp.acct(50));

INSERT INTO public.whiteboards (id, owner_id) SELECT pg_temp.board(n), pg_temp.acct(99) FROM generate_series(1, 4) AS n;
INSERT INTO public.elemental_boards (edition, board_id, element, team_id) VALUES
  ('elemental-2026', pg_temp.board(1), 'water', pg_temp.t('water')),
  ('elemental-2026', pg_temp.board(2), 'fire', pg_temp.t('fire')),
  ('elemental-2026', pg_temp.board(3), 'earth', pg_temp.t('earth')),
  -- An element board with no team: never counted.
  ('elemental-2026', pg_temp.board(4), 'water', NULL);

-- "Now" is Sat 5 Dec 21:00 Bangkok (14:00Z).
INSERT INTO public.whiteboard_changes (whiteboard_id, user_id, items, created_at) VALUES
  -- Water: person 1 on 4 Dec 10:00 Bangkok, twice today at 20:55 (two in one bucket), person 2 at 20:41.
  (pg_temp.board(1), pg_temp.acct(1), '[]', '2026-12-04T03:00:00Z'),
  (pg_temp.board(1), pg_temp.acct(1), '[]', '2026-12-05T13:55:00Z'),
  (pg_temp.board(1), pg_temp.acct(1), '[]', '2026-12-05T13:56:00Z'),
  (pg_temp.board(1), pg_temp.acct(2), '[]', '2026-12-05T13:41:00Z'),
  -- Fire: person 4 at 00:30 today, and 30 Nov (only in the 7-day sparkline, before 4 Dec).
  (pg_temp.board(2), pg_temp.acct(4), '[]', '2026-12-04T17:30:00Z'),
  (pg_temp.board(2), pg_temp.acct(4), '[]', '2026-11-30T05:00:00Z'),
  -- Never counted: staff and the bot on water's board, person 4 on water's board,
  -- person 9 (no team), an unknown saver, the teamless board, and after "now".
  (pg_temp.board(1), pg_temp.acct(50), '[]', '2026-12-05T13:58:00Z'),
  (pg_temp.board(1), pg_temp.acct(99), '[]', '2026-12-05T13:58:00Z'),
  (pg_temp.board(1), pg_temp.acct(4), '[]', '2026-12-05T13:58:00Z'),
  (pg_temp.board(3), pg_temp.acct(9), '[]', '2026-12-05T13:58:00Z'),
  (pg_temp.board(1), NULL, '[]', '2026-12-05T13:58:00Z'),
  (pg_temp.board(4), pg_temp.acct(1), '[]', '2026-12-05T13:58:00Z'),
  (pg_temp.board(1), pg_temp.acct(1), '[]', '2026-12-05T14:00:01Z');

DO $$
DECLARE
  v jsonb := public.elemental_admin_usage('elemental-2026', '2026-12-04', '2026-12-05T21:00:00+07:00');
  l jsonb := v -> 'live';
  w jsonb;
  f jsonb;
  e jsonb;
  h jsonb := v -> 'history';
BEGIN
  ASSERT v ->> 'today' = '2026-12-05', 'today: ' || v::text;
  -- Live: 20:50 to 21:00. Person 1 (20:55, 20:56) only; person 2 edited at 20:41.
  ASSERT (l ->> 'editors_10m')::int = 1 AND (l ->> 'teams_10m')::int = 1, 'live: ' || l::text;
  -- 00:00 to 21:00 is 127 buckets (0..126); 00:30 is bucket 3, 20:41 bucket 124, 20:55 and 20:56 bucket 125.
  ASSERT jsonb_array_length(l -> 'buckets_today') = 127, 'buckets: ' || l::text;
  ASSERT (l -> 'buckets_today' ->> 3)::int = 1 AND (l -> 'buckets_today' ->> 124)::int = 1
     AND (l -> 'buckets_today' ->> 125)::int = 2 AND (l -> 'buckets_today' ->> 126)::int = 0, 'bucket counts: ' || l::text;
  ASSERT (SELECT sum(x::int) FROM jsonb_array_elements_text(l -> 'buckets_today') x) = 4, 'only real edits today';

  ASSERT jsonb_array_length(v -> 'teams') = 3, 'three live teams: ' || v::text;
  SELECT x INTO w FROM jsonb_array_elements(v -> 'teams') x WHERE x ->> 'element' = 'water';
  SELECT x INTO f FROM jsonb_array_elements(v -> 'teams') x WHERE x ->> 'element' = 'fire';
  SELECT x INTO e FROM jsonb_array_elements(v -> 'teams') x WHERE x ->> 'element' = 'earth';
  ASSERT (w ->> 'team_size')::int = 3 AND (f ->> 'team_size')::int = 2 AND (e ->> 'team_size')::int = 2, 'sizes: ' || v::text;
  ASSERT (w ->> 'edits_today')::int = 3 AND (w ->> 'edits_24h')::int = 3 AND (w ->> 'editors_24h')::int = 2, 'water: ' || w::text;
  ASSERT (w ->> 'last_edit_at')::timestamptz = '2026-12-05T13:56:00Z', 'water last edit: ' || w::text;
  ASSERT w -> 'days_7' = '[0, 0, 0, 0, 0, 1, 3]'::jsonb, 'water days: ' || w::text;
  ASSERT (f ->> 'edits_today')::int = 1 AND f -> 'days_7' = '[0, 1, 0, 0, 0, 0, 1]'::jsonb, 'fire: ' || f::text;
  ASSERT (e ->> 'edits_today')::int = 0 AND (e ->> 'edits_24h')::int = 0 AND e -> 'last_edit_at' = 'null'::jsonb
     AND e -> 'days_7' = '[0, 0, 0, 0, 0, 0, 0]'::jsonb, 'earth is quiet: ' || e::text;
  -- Numbers, ids, slots and elements only.
  ASSERT (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(w) k) = ARRAY['days_7', 'editors_24h', 'edits_24h', 'edits_today',
    'element', 'last_edit_at', 'slot', 'team_id', 'team_size'], 'team keys: ' || w::text;

  -- History: 4 Dec and 5 Dec only (nothing after today).
  ASSERT jsonb_array_length(h) = 2, 'history days: ' || h::text;
  ASSERT h -> 0 = '{"day": "2026-12-04", "edits": 1, "active_teams": 1, "editors": 1, "live_teams": 3}'::jsonb, 'history 4 Dec: ' || h::text;
  ASSERT h -> 1 = '{"day": "2026-12-05", "edits": 4, "active_teams": 2, "editors": 3, "live_teams": 3}'::jsonb, 'history 5 Dec: ' || h::text;
END $$;

-- Another edition sees none of this; p_from after today is clamped to today.
DO $$
DECLARE
  v jsonb := public.elemental_admin_usage('elemental-dryrun', '2026-12-09', '2026-12-05T21:00:00+07:00');
BEGIN
  ASSERT jsonb_array_length(v -> 'teams') = 0 AND (v -> 'live' ->> 'editors_10m')::int = 0, 'dry run is empty: ' || v::text;
  ASSERT jsonb_array_length(v -> 'history') = 1, 'from clamped to today: ' || v::text;
END $$;

DO $$
DECLARE
  d jsonb := public.elemental_admin_db_health();
BEGIN
  ASSERT (d ->> 'connections')::int >= 1 AND (d ->> 'max_connections')::int > 0, 'health: ' || d::text;
  ASSERT (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(d) k)
    = ARRAY['active', 'connections', 'lock_waits', 'max_connections', 'started_at', 'stuck'], 'health keys: ' || d::text;
END $$;

-- service_role only.
DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['public.elemental_admin_usage(text, date, timestamptz)', 'public.elemental_admin_db_health()'] LOOP
    ASSERT has_function_privilege('service_role', f, 'EXECUTE'), 'service role may read ' || f;
    ASSERT NOT has_function_privilege('anon', f, 'EXECUTE'), 'anon may not: ' || f;
    ASSERT NOT has_function_privilege('authenticated', f, 'EXECUTE'), 'signed-in users may not: ' || f;
    ASSERT NOT has_function_privilege('elemental_bot', f, 'EXECUTE'), 'the bot may not: ' || f;
  END LOOP;
END $$;

SET ROLE service_role;
DO $$
BEGIN
  ASSERT jsonb_array_length(public.elemental_admin_usage('elemental-2026', '2026-12-04', '2026-12-05T21:00:00+07:00') -> 'teams') = 3,
    'service role reads it';
  ASSERT (public.elemental_admin_db_health() ->> 'max_connections')::int > 0, 'service role reads health';
END $$;
RESET ROLE;
