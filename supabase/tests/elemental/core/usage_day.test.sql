-- Elemental daily usage report (20261205180000): the 24 hours ending at the
-- report time, numbers only, for the bot alone. Made-up ids; no real people or boards.

INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-8000-0000000000c1'), ('00000000-0000-4000-8000-0000000000c2');
INSERT INTO public.whiteboards (id, owner_id) VALUES
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1'),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c1'),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000c1'),
  ('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000c1');
-- d1, d2: the event's boards; d3: the rehearsal's; d4: not an Elemental board.
INSERT INTO public.elemental_boards (edition, board_id, element) VALUES
  ('elemental-2026', '00000000-0000-4000-8000-0000000000d1', 'water'),
  ('elemental-2026', '00000000-0000-4000-8000-0000000000d2', 'fire'),
  ('elemental-dryrun', '00000000-0000-4000-8000-0000000000d3', 'water');

-- The window ending 5 Dec 22:00 Bangkok (15:00Z) runs from 4 Dec 22:00 Bangkok (4 Dec 15:00Z).
INSERT INTO public.whiteboard_changes (whiteboard_id, user_id, items, created_at) VALUES
  -- 4 Dec 22:00 sharp (bucket 0), midnight (bucket 12), 5 Dec 13:17 and 13:19 (bucket 91), 21:59:59 (bucket 143).
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', '[]', '2026-12-04T15:00:00Z'),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', '[]', '2026-12-04T17:00:00Z'),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c2', '[]', '2026-12-05T06:17:00Z'),
  ('00000000-0000-4000-8000-0000000000d2', NULL, '[]', '2026-12-05T06:19:30Z'),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c1', '[]', '2026-12-05T14:59:59Z'),
  -- Outside the window (4 Dec 21:59:59 and 5 Dec 22:00 Bangkok), another edition, a non-Elemental board.
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', '[]', '2026-12-04T14:59:59Z'),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', '[]', '2026-12-05T15:00:00Z'),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000c2', '[]', '2026-12-05T06:17:00Z'),
  ('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000c2', '[]', '2026-12-05T06:17:00Z');

DO $$
DECLARE
  v jsonb := public.elemental_bot_usage_window('elemental-2026', '2026-12-05T22:00:00+07:00');
  b jsonb := v -> 'buckets';
BEGIN
  ASSERT jsonb_array_length(b) = 144, '144 ten-minute buckets: ' || v::text;
  ASSERT (b ->> 0)::int = 1 AND (b ->> 12)::int = 1 AND (b ->> 91)::int = 2 AND (b ->> 143)::int = 1, 'buckets from the window start: ' || b::text;
  ASSERT (SELECT sum(x::int) FROM jsonb_array_elements_text(b) x) = 5, 'only the window''s rows on the edition''s boards';
  ASSERT (v ->> 'changes')::int = 5, 'changes: ' || v::text;
  ASSERT (v ->> 'users')::int = 2, 'distinct savers, unknown savers not counted: ' || v::text;
  ASSERT (v ->> 'boards')::int = 2, 'distinct boards: ' || v::text;
  ASSERT (v ->> 'from')::timestamptz = '2026-12-04T15:00:00Z'::timestamptz, 'from: ' || v::text;
  ASSERT (v ->> 'until')::timestamptz = '2026-12-05T15:00:00Z'::timestamptz, 'until: ' || v::text;
  -- Numbers and the window's two ends only: no ids, names or text.
  ASSERT (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(v) k) = ARRAY['boards', 'buckets', 'changes', 'from', 'until', 'users'], 'keys: ' || v::text;
END $$;

DO $$
DECLARE
  v jsonb := public.elemental_bot_usage_window('elemental-2026', '2026-12-08T22:00:00+07:00');
BEGIN
  ASSERT jsonb_array_length(v -> 'buckets') = 144 AND (v ->> 'changes')::int = 0 AND (v ->> 'users')::int = 0 AND (v ->> 'boards')::int = 0,
    'a quiet window is 144 zeros: ' || v::text;
END $$;

DO $$
BEGIN
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_usage_window(text, timestamptz)', 'EXECUTE'), 'bot may read it';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_usage_window(text, timestamptz)', 'EXECUTE'), 'anon may not';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_usage_window(text, timestamptz)', 'EXECUTE'), 'signed-in users may not';
  ASSERT NOT has_function_privilege('service_role', 'public.elemental_bot_usage_window(text, timestamptz)', 'EXECUTE'), 'service role may not';
END $$;

-- As the bot login itself.
SET ROLE elemental_bot;
DO $$
BEGIN
  ASSERT (public.elemental_bot_usage_window('elemental-2026', '2026-12-05T22:00:00+07:00') ->> 'changes')::int = 5, 'the bot reads it';
END $$;
RESET ROLE;
