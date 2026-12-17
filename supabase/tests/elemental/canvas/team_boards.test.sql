-- Elemental team boards (20261202190000_elemental_team_boards.sql): the board
-- is made once from the bot's frame and linked, kept in step with the team's
-- element and plot label, and its members follow what the bot passes.
\ir helpers.psql
SELECT pg_temp.world();

-- The frame the bot would build for a team (lib/elemental/board/frame.ts), cut down:
-- the frame, a header and the test zone.
CREATE FUNCTION pg_temp.team_frame(p_team uuid, p_label text, p_owner uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_array(
      jsonb_build_object('id', 'elemental-' || p_team || '-header', 'type', 'text', 'x', 140, 'y', 120, 'width', 600,
        'height', 40, 'index', 'a0', 'version', 1, 'versionNonce', 7, 'isDeleted', false, 'frameId', 'elemental-' || p_team,
        'locked', true, 'text', p_label || '   E1.1 · E1.2', 'originalText', p_label || '   E1.1 · E1.2',
        'customData', jsonb_build_object('elementalHeader', true, 'createdBy', p_owner::text)))
    || (SELECT jsonb_agg(z || jsonb_build_object('index', CASE WHEN z ->> 'type' = 'text' THEN 'a2' ELSE 'a1' END))
        FROM jsonb_array_elements(pg_temp.zone('elemental-' || p_team || '-zone-test', 'elemental-' || p_team, 'test', 'a1')) z)
    || jsonb_build_array(pg_temp.frame('elemental-' || p_team, 'a3', 'elemental-' || p_team, p_owner)
        || jsonb_build_object('name', p_label)
        || jsonb_build_object('customData', jsonb_build_object('project', 'elemental-' || p_team, 'owner', p_owner::text,
             'createdBy', p_owner::text, 'editors', '[]'::jsonb, 'elementalTeam', p_team::text, 'elementalLabel', p_label)));
$$;

DO $$
DECLARE
  g text := pg_temp.g_real();
  t uuid := pg_temp.team_id(12);
  r jsonb;
  b uuid;
  one uuid;
BEGIN
  -- An entry before the board: it waits for a canvas.
  one := (pg_temp.tester(1, 1) ->> 'id')::uuid;
  ASSERT (SELECT canvas_status FROM public.elemental_tester_entries WHERE id = one) = 'none', 'no canvas yet';

  -- First call: nothing written, the bot is told whom to build the frame for.
  r := public.elemental_bot_board_ensure(g, t, NULL);
  ASSERT (r ->> 'needs_frame')::boolean AND (r ->> 'owner_id')::uuid = pg_temp.owner()
     AND r ->> 'label' = 'fire-12' AND r ->> 'frame_id' = 'elemental-' || t, 'needs frame: ' || r::text;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_boards WHERE team_id IS NOT NULL), 'nothing made yet';

  -- Another team's frame, or a frame owned by someone else, is refused.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_board_ensure(%L, %L, %L)',
    g, t, pg_temp.team_frame(pg_temp.team_id(40), 'fire-12', pg_temp.owner())), 'bad_frame');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_board_ensure(%L, %L, %L)',
    g, t, pg_temp.team_frame(t, 'fire-12', pg_temp.acct('a1'))), 'bad_frame');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_board_ensure(%L, %L, %L)', g, gen_random_uuid(), NULL), 'team_not_found');

  -- Made: private, owned by the element boards' owner, linked, the entry queued for its note.
  r := public.elemental_bot_board_ensure(g, t, pg_temp.team_frame(t, 'fire-12', pg_temp.owner()));
  b := (r ->> 'board_id')::uuid;
  ASSERT NOT (r ->> 'needs_frame')::boolean AND (r ->> 'created')::boolean AND (r ->> 'linked')::boolean, 'made: ' || r::text;
  ASSERT (SELECT link_access FROM public.whiteboards WHERE id = b) = 'none', 'board is private';
  ASSERT (SELECT owner_id FROM public.whiteboards WHERE id = b) = pg_temp.owner(), 'owner';
  ASSERT (SELECT title FROM public.whiteboards WHERE id = b) = 'Elemental fire-12', 'title is the plot label';
  ASSERT (SELECT element FROM public.elemental_boards WHERE team_id = t) = 'fire', 'board row';
  ASSERT (SELECT frame_id FROM public.elemental_canvas_links WHERE team_id = t) = 'elemental-' || t, 'linked';
  ASSERT (SELECT canvas_status FROM public.elemental_tester_entries WHERE id = one) = 'pending', 'entry waits for its note';
  -- The note's target finds the test zone on the new frame.
  r := public.elemental_bot_canvas_target(g, one);
  ASSERT (r ->> 'linked')::boolean AND (r ->> 'board_id')::uuid = b AND r -> 'zone' IS NOT NULL AND r -> 'zone' <> 'null'::jsonb,
    'target: ' || r::text;

  -- Again: nothing to do.
  r := public.elemental_bot_board_ensure(g, t, NULL);
  ASSERT NOT (r ->> 'created')::boolean AND NOT (r ->> 'linked')::boolean AND NOT (r ->> 'renamed')::boolean, 'idempotent: ' || r::text;
  ASSERT (SELECT count(*) FROM public.elemental_boards WHERE team_id = t) = 1, 'one board per team';
END $$;

-- Access: editors, viewers, people with no account, removal, and the locked team.
DO $$
DECLARE
  g text := pg_temp.g_real();
  t uuid := pg_temp.team_id(12);
  b uuid := (SELECT board_id FROM public.elemental_boards WHERE team_id = t);
  r jsonb;
BEGIN
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_board_access(%L, %L, %L, %L)',
    g, pg_temp.team_id(40), '{}'::text[], '{}'::text[]), 'board_not_found');

  -- uid 1 and 3 edit, uid 50 views (a staff Helper), uid 7 has no account; junk is dropped.
  r := public.elemental_bot_board_access(g, t, ARRAY[pg_temp.uid(1), pg_temp.uid(3), pg_temp.uid(7), 'not-an-id'], ARRAY[pg_temp.uid(50), pg_temp.uid(1)]);
  ASSERT (r ->> 'editors')::int = 2 AND (r ->> 'viewers')::int = 1 AND (r ->> 'unlinked')::int = 1, 'access: ' || r::text;
  ASSERT (SELECT role FROM public.whiteboard_members WHERE whiteboard_id = b AND user_id = pg_temp.acct('a1')) = 'editor', 'a1 edits (edit wins)';
  ASSERT (SELECT role FROM public.whiteboard_members WHERE whiteboard_id = b AND user_id = pg_temp.acct('a3')) = 'editor', 'a3 edits';
  ASSERT (SELECT role FROM public.whiteboard_members WHERE whiteboard_id = b AND user_id = pg_temp.acct('a9')) = 'viewer', 'a9 views';
  ASSERT pg_temp.el(b, 'elemental-' || t) -> 'customData' -> 'editors'
         = to_jsonb(ARRAY(SELECT x::text FROM unnest(ARRAY[pg_temp.acct('a1'), pg_temp.acct('a3')]) x ORDER BY 1)),
    'canvas editors follow: ' || (pg_temp.el(b, 'elemental-' || t) -> 'customData')::text;

  -- Someone leaves: removed from the board and the canvas.
  r := public.elemental_bot_board_access(g, t, ARRAY[pg_temp.uid(1)], ARRAY[pg_temp.uid(50)]);
  ASSERT (r ->> 'removed')::int = 1, 'removed: ' || r::text;
  ASSERT NOT EXISTS (SELECT 1 FROM public.whiteboard_members WHERE whiteboard_id = b AND user_id = pg_temp.acct('a3')), 'a3 gone';
  ASSERT pg_temp.el(b, 'elemental-' || t) -> 'customData' -> 'editors' = jsonb_build_array(pg_temp.acct('a1')::text), 'canvas team shrinks';

  -- Locked (fewer than 2): the student only views, the canvas has no team.
  r := public.elemental_bot_board_access(g, t, '{}'::text[], ARRAY[pg_temp.uid(1)]);
  ASSERT (SELECT role FROM public.whiteboard_members WHERE whiteboard_id = b AND user_id = pg_temp.acct('a1')) = 'viewer', 'locked: view only';
  ASSERT pg_temp.el(b, 'elemental-' || t) -> 'customData' -> 'editors' = '[]'::jsonb, 'locked: no canvas team';
  -- The owner is never listed as a member.
  r := public.elemental_bot_board_access(g, t, ARRAY[pg_temp.uid(1)], '{}'::text[]);
  ASSERT NOT EXISTS (SELECT 1 FROM public.whiteboard_members WHERE whiteboard_id = b AND user_id = pg_temp.owner()), 'owner not a member';
END $$;

-- An element change: the board follows (element, title, frame name, header) and is linked again.
DO $$
DECLARE
  g text := pg_temp.g_real();
  t uuid := pg_temp.team_id(12);
  b uuid := (SELECT board_id FROM public.elemental_boards WHERE team_id = t);
  r jsonb;
  label text;
BEGIN
  PERFORM public.elemental_bot_team_set_element(g, pg_temp.staff(), 12, 'water', ARRAY[7]);
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_canvas_links WHERE team_id = t), 'set_element drops the link';
  r := public.elemental_bot_board_ensure(g, t, NULL);
  label := 'water-07';
  ASSERT (r ->> 'board_id')::uuid = b AND (r ->> 'renamed')::boolean AND (r ->> 'linked')::boolean AND r ->> 'label' = label,
    'moved: ' || r::text;
  ASSERT (SELECT element FROM public.elemental_boards WHERE team_id = t) = 'water', 'board element';
  ASSERT (SELECT title FROM public.whiteboards WHERE id = b) = 'Elemental ' || label, 'title';
  ASSERT pg_temp.el(b, 'elemental-' || t) ->> 'name' = label, 'frame name';
  ASSERT pg_temp.el(b, 'elemental-' || t) -> 'customData' ->> 'elementalLabel' = label, 'frame label';
  ASSERT pg_temp.el(b, 'elemental-' || t || '-header') ->> 'text' LIKE label || ' %', 'header';
  ASSERT (SELECT frame_id FROM public.elemental_canvas_links WHERE team_id = t) = 'elemental-' || t, 'relinked';
  -- Seed's element boards are left alone.
  ASSERT (SELECT count(*) FROM public.elemental_boards WHERE team_id IS NULL) = 2, 'element boards untouched';
END $$;

-- A 3-digit plot keeps every digit: lpad(slot, 2) used to cut slot 114 to "11",
-- so a team moved to fire-114 had a board labelled fire-11.
DO $$
DECLARE
  g text := pg_temp.g_real();
  t uuid := pg_temp.team_id(7);
  b uuid := (SELECT board_id FROM public.elemental_boards WHERE team_id = pg_temp.team_id(7));
  r jsonb;
BEGIN
  ASSERT public.elemental__plot_label('water', 3) = 'water-03', 'one digit is padded';
  ASSERT public.elemental__plot_label('air', 61) = 'air-61', 'two digits';
  ASSERT public.elemental__plot_label('fire', 114) = 'fire-114', 'three digits kept: ' || public.elemental__plot_label('fire', 114);

  PERFORM public.elemental_bot_team_set_element(g, pg_temp.staff(), 7, 'fire', ARRAY[114]);
  r := public.elemental_bot_board_ensure(g, t, NULL);
  ASSERT (r ->> 'board_id')::uuid = b AND (r ->> 'renamed')::boolean AND r ->> 'label' = 'fire-114', 'moved to 114: ' || r::text;
  ASSERT (SELECT title FROM public.whiteboards WHERE id = b) = 'Elemental fire-114', 'title';
  ASSERT pg_temp.el(b, 'elemental-' || t) ->> 'name' = 'fire-114', 'frame name';
  ASSERT pg_temp.el(b, 'elemental-' || t) -> 'customData' ->> 'elementalLabel' = 'fire-114', 'frame label';
  ASSERT pg_temp.el(b, 'elemental-' || t || '-header') ->> 'text' LIKE 'fire-114 %', 'header';

  -- Back to water-07 for the tests below.
  PERFORM public.elemental_bot_team_set_element(g, pg_temp.staff(), 114, 'water', ARRAY[7]);
  r := public.elemental_bot_board_ensure(g, t, NULL);
  ASSERT r ->> 'label' = 'water-07' AND pg_temp.el(b, 'elemental-' || t || '-header') ->> 'text' LIKE 'water-07 %', 'back: ' || r::text;
END $$;

-- An archived team's board is closed: every member taken off.
DO $$
DECLARE
  g text := pg_temp.g_real();
  t uuid := pg_temp.team_id(7);
  b uuid := (SELECT board_id FROM public.elemental_boards WHERE team_id = pg_temp.team_id(7));
BEGIN
  PERFORM public.elemental_bot_board_access(g, t, ARRAY[pg_temp.uid(1), pg_temp.uid(3)], ARRAY[pg_temp.uid(50)]);
  ASSERT public.elemental_bot_board_close_dead(g) = 0, 'live team boards are left alone';
  PERFORM public.elemental_bot_team_archive(g, pg_temp.staff(), 7);
  ASSERT public.elemental_bot_board_close_dead(g) = 3, 'archived board cleared';
  ASSERT NOT EXISTS (SELECT 1 FROM public.whiteboard_members WHERE whiteboard_id = b), 'nobody left on it';
END $$;

-- Grants: the bot and service_role may call them; nobody else; helpers for no one.
DO $$
BEGIN
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_board_ensure(text, uuid, jsonb)', 'EXECUTE'), 'bot ensure';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_board_access(text, uuid, text[], text[])', 'EXECUTE'), 'bot access';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_staff_ids(text)', 'EXECUTE'), 'bot staff ids';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_board_close_dead(text)', 'EXECUTE'), 'bot close dead';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_board_access(text, uuid, text[], text[])', 'EXECUTE'), 'authenticated';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_board_ensure(text, uuid, jsonb)', 'EXECUTE'), 'anon';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental__save_as_owner(uuid, jsonb)', 'EXECUTE'), 'helper';
END $$;
