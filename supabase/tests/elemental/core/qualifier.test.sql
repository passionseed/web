-- Elemental qualifier slots (20261209040000_elemental_qualifier_slots.sql). Made-up ids only.
\ir helpers.psql
SELECT pg_temp.setup();

-- The display name (board_name) comes from 20261128120000_hackathon_team_name_style.sql, outside the Elemental set.
ALTER TABLE public.hackathon_event_teams ADD COLUMN IF NOT EXISTS board_name text;

DO $$
DECLARE
  a uuid := (pg_temp.team('Slot A', 'water', 71, 72) ->> 'team_id')::uuid;
  b uuid := (pg_temp.team('Slot B', 'fire', 73, 74) ->> 'team_id')::uuid;
  c uuid := (pg_temp.team('Slot C', 'air', 75, 76) ->> 'team_id')::uuid;
  base timestamptz := date_trunc('hour', now()) + interval '2 hours';
  s_a uuid; s_b uuid; s_free uuid; s_break uuid; s_past uuid;
  r jsonb;
  ed text;
BEGIN
  SELECT edition INTO ed FROM public.elemental_teams WHERE id = a;
  UPDATE public.elemental_teams SET discord_channel_id = '700000000000000071', status = 'active' WHERE id = a;
  UPDATE public.elemental_teams SET discord_channel_id = '700000000000000073', status = 'active' WHERE id = b;
  UPDATE public.elemental_teams SET discord_channel_id = '700000000000000075', status = 'active' WHERE id = c;

  -- Not set up yet: appending has nowhere to go.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_qualifier_move(%L, %L, %L, NULL)', pg_temp.g_real(), pg_temp.uid(71), a), 'qualifier_not_set');

  -- Room 1: A at base, a break, a free slot; room 2: B at base, and a slot already past.
  INSERT INTO public.elemental_qualifier_slots (edition, room, starts_at, team_id) VALUES (ed, 1, base, a) RETURNING id INTO s_a;
  INSERT INTO public.elemental_qualifier_slots (edition, room, starts_at, is_break) VALUES (ed, 1, base + interval '5 minutes', true) RETURNING id INTO s_break;
  INSERT INTO public.elemental_qualifier_slots (edition, room, starts_at) VALUES (ed, 1, base + interval '10 minutes') RETURNING id INTO s_free;
  INSERT INTO public.elemental_qualifier_slots (edition, room, starts_at, team_id) VALUES (ed, 2, base, b) RETURNING id INTO s_b;
  INSERT INTO public.elemental_qualifier_slots (edition, room, starts_at) VALUES (ed, 2, now() - interval '10 minutes') RETURNING id INTO s_past;

  -- The board: every slot, every live team with a channel.
  r := public.elemental_bot_qualifier_board(pg_temp.g_real());
  ASSERT jsonb_array_length(r -> 'slots') = 5, 'slots: ' || r::text;
  ASSERT jsonb_array_length(r -> 'teams') = 3, 'teams: ' || r::text;
  ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(r -> 'slots') x WHERE x ->> 'team_id' = a::text AND x ->> 'project_name' = 'Slot A'), 'slot carries the team';
  -- A display name set on the web wins, as the staff timetable lists teams by it.
  UPDATE public.hackathon_event_teams h SET board_name = 'Shown A' FROM public.elemental_teams t WHERE t.id = a AND h.id = t.hackathon_team_id;
  IF FOUND THEN
    r := public.elemental_bot_qualifier_board(pg_temp.g_real());
    ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(r -> 'teams') x WHERE x ->> 'team_id' = a::text AND x ->> 'project_name' = 'Shown A'), 'display name: ' || r::text;
  END IF;

  -- Taken, a break, past: refused, nothing changes.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_qualifier_move(%L, %L, %L, %L)', pg_temp.g_real(), pg_temp.uid(71), a, s_b), 'slot_taken');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_qualifier_move(%L, %L, %L, %L)', pg_temp.g_real(), pg_temp.uid(71), a, s_break), 'slot_not_found');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_qualifier_move(%L, %L, %L, %L)', pg_temp.g_real(), pg_temp.uid(71), a, s_past), 'slot_past');
  ASSERT (SELECT team_id FROM public.elemental_qualifier_slots WHERE id = s_a) = a, 'A keeps its slot after refusals';

  -- Its own slot: no change.
  r := public.elemental_bot_qualifier_move(pg_temp.g_real(), pg_temp.uid(71), a, s_a);
  ASSERT NOT (r ->> 'changed')::boolean, 'own slot: ' || r::text;

  -- A moves to the free slot: the old one is freed.
  r := public.elemental_bot_qualifier_move(pg_temp.g_real(), pg_temp.uid(71), a, s_free);
  ASSERT (r ->> 'changed')::boolean AND (r ->> 'slot_id')::uuid = s_free AND (r ->> 'room')::integer = 1, 'moved: ' || r::text;
  ASSERT (SELECT team_id FROM public.elemental_qualifier_slots WHERE id = s_a) IS NULL, 'old slot freed';
  ASSERT (SELECT claimed_by FROM public.elemental_qualifier_slots WHERE id = s_free) = pg_temp.uid(71), 'who moved is kept';
  ASSERT (SELECT count(*) FROM public.elemental_qualifier_slots WHERE team_id = a) = 1, 'one slot per team';

  -- C appends: room 2 ends first (its last slot is base), so C gets room 2 at base + 5.
  r := public.elemental_bot_qualifier_move(pg_temp.g_real(), pg_temp.uid(75), c, NULL);
  ASSERT (r ->> 'room')::integer = 2 AND (r ->> 'starts_at')::timestamptz = base + interval '5 minutes', 'appended: ' || r::text;

  -- B says it is not going onsite: its slot is freed, the time and person kept.
  r := public.elemental_bot_qualifier_optout(pg_temp.g_real(), pg_temp.uid(73), b);
  ASSERT (r ->> 'room')::integer = 2 AND (r ->> 'starts_at')::timestamptz = base, 'freed: ' || r::text;
  ASSERT (SELECT team_id FROM public.elemental_qualifier_slots WHERE id = s_b) IS NULL, 'B slot free';
  ASSERT (SELECT optout_by FROM public.elemental_qualifier_teams WHERE team_id = b) = pg_temp.uid(73), 'optout kept';
  r := public.elemental_bot_qualifier_optout(pg_temp.g_real(), pg_temp.uid(73), b);
  ASSERT r IS NULL, 'second optout frees nothing: ' || coalesce(r::text, 'null');

  -- B changes its mind and takes A's old slot: the optout is cleared.
  r := public.elemental_bot_qualifier_move(pg_temp.g_real(), pg_temp.uid(74), b, s_a);
  ASSERT (r ->> 'changed')::boolean, 'B back: ' || r::text;
  ASSERT (SELECT optout_at FROM public.elemental_qualifier_teams WHERE team_id = b) IS NULL, 'optout cleared';

  -- The post and the reminder marks.
  ASSERT public.elemental_bot_qualifier_set_post(pg_temp.g_real(), a, '700000000000000071', '710000000000000071'), 'post kept';
  ASSERT (SELECT post_message_id FROM public.elemental_qualifier_teams WHERE team_id = a) = '710000000000000071', 'post id';
  ASSERT public.elemental_bot_qualifier_mark_reminded(pg_temp.g_real(), ARRAY[s_free]) = 1, 'marked once';
  ASSERT public.elemental_bot_qualifier_mark_reminded(pg_temp.g_real(), ARRAY[s_free]) = 0, 'never twice';
  -- A move clears the reminder, so the new time is reminded too.
  r := public.elemental_bot_qualifier_move(pg_temp.g_real(), pg_temp.uid(71), a, NULL);
  ASSERT (SELECT reminded_at FROM public.elemental_qualifier_slots WHERE team_id = a) IS NULL, 'new slot not reminded yet';

  -- Another guild's edition never sees or moves these teams.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_qualifier_move(%L, %L, %L, %L)', pg_temp.g_dry(), pg_temp.uid(71), a, s_free), 'team_not_found');
  ASSERT jsonb_array_length(public.elemental_bot_qualifier_board(pg_temp.g_dry()) -> 'slots') = 0, 'dry run sees no slots';

  -- The bot role may call them; students' roles may not.
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_qualifier_move(text, text, uuid, uuid)', 'EXECUTE'), 'bot can move';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_qualifier_move(text, text, uuid, uuid)', 'EXECUTE'), 'anon cannot';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_qualifier_board(text)', 'EXECUTE'), 'authenticated cannot';
END;
$$;
