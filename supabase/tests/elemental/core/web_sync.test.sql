-- Elemental web team sync (20261204200000): the bot mirrors web team joins,
-- leaves and renames onto the island every 30 minutes until team changes close.
-- Every id and name here is made up.
\ir helpers.psql
SELECT pg_temp.setup();

-- A one-person paid sign-up with a linked Discord id, on a web team (or none).
CREATE FUNCTION pg_temp.signup(p_discord text, p_team uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  v uuid := pg_temp.reg('elemental-2026', 'paid', 1);
BEGIN
  UPDATE public.hackathon_event_registrations SET discord_user_id = p_discord, team_id = p_team WHERE id = v;
  RETURN v;
END;
$$;
-- A web team, made n minutes ago (the sync goes oldest first).
CREATE FUNCTION pg_temp.hteam(p_name text, p_element text, p_age integer) RETURNS uuid LANGUAGE sql AS $$
  INSERT INTO public.hackathon_event_teams (event_slug, name, element, element_set_by, created_at)
  VALUES ('elemental-2026', p_name, p_element, CASE WHEN p_element IS NULL THEN NULL ELSE 'team' END,
          now() - make_interval(mins => p_age))
  RETURNING id;
$$;
-- One run as the bot would make it; the staff-role holder is person 39.
CREATE FUNCTION pg_temp.run() RETURNS jsonb LANGUAGE sql AS $$
  SELECT public.elemental_bot_web_team_sync(pg_temp.g_real(), ARRAY[pg_temp.uid(39)],
    '{"water":[7,8],"earth":[20,21],"air":[30,31],"fire":[40,41],"aether":[50,51]}'::jsonb);
$$;
CREATE FUNCTION pg_temp.island(p_web uuid) RETURNS public.elemental_teams LANGUAGE sql AS $$
  SELECT * FROM public.elemental_teams WHERE edition = 'elemental-2026' AND hackathon_team_id = p_web;
$$;
CREATE FUNCTION pg_temp.team_of(n integer) RETURNS uuid LANGUAGE sql AS $$
  SELECT team_id FROM public.elemental_members WHERE edition = 'elemental-2026' AND discord_user_id = pg_temp.uid(n);
$$;
CREATE FUNCTION pg_temp.size(p_team uuid) RETURNS integer LANGUAGE sql AS $$
  SELECT count(*)::integer FROM public.elemental_members WHERE team_id = p_team;
$$;

CREATE TEMP TABLE ids (name text PRIMARY KEY, id uuid);

-- Grants: the bot only.
DO $$
BEGIN
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_web_team_sync(text,text[],jsonb)', 'EXECUTE'), 'bot may run the sync';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_web_sync_candidates(text)', 'EXECUTE'), 'bot may read candidates';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_web_team_sync(text,text[],jsonb)', 'EXECUTE'), 'anon may not';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_web_team_sync(text,text[],jsonb)', 'EXECUTE'), 'authenticated may not';
  -- The rehearsal server has no web teams.
  ASSERT public.elemental_bot_web_team_sync(pg_temp.g_dry(), NULL, NULL) ->> 'state' = 'not_event', 'rehearsal: nothing';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_web_sync_candidates(pg_temp.g_dry())), 'rehearsal: no candidates';
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_web_team_sync(%L, %L::text[], NULL)',
    pg_temp.g_real(), ARRAY['not-an-id']), 'bad_user');
END $$;

-- Three web teams: River Lab (water), Stone Works (no element), Wind Farm (air, with a staff-role holder on it).
DO $$
DECLARE
  a uuid := pg_temp.hteam('River Lab', 'water', 30);
  b uuid := pg_temp.hteam('Stone Works', NULL, 20);
  c uuid := pg_temp.hteam('Wind Farm', 'air', 10);
BEGIN
  INSERT INTO ids VALUES ('a', a), ('b', b), ('c', c);
  INSERT INTO ids VALUES ('a1', pg_temp.signup(pg_temp.uid(11), a)), ('a2', pg_temp.signup(pg_temp.uid(12), a)),
    ('b1', pg_temp.signup(pg_temp.uid(21), b)), ('b2', pg_temp.signup(pg_temp.uid(22), b)),
    ('c1', pg_temp.signup(pg_temp.uid(31), c)), ('c2', pg_temp.signup(pg_temp.uid(32), c)),
    ('s', pg_temp.signup(pg_temp.uid(39), c));
  ASSERT (SELECT count(*) FROM public.elemental_bot_web_sync_candidates(pg_temp.g_real())) = 7, 'every linked teammate is a candidate';
END $$;

-- First run: members made, teams mirrored, the no-element team balanced, staff never added.
DO $$
DECLARE
  v jsonb := pg_temp.run();
  a public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'a'));
  b public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'b'));
  c public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'c'));
BEGIN
  ASSERT v ->> 'state' = 'ok', v::text;
  ASSERT (v -> 'members' ->> 'new')::int = 6 AND (v ->> 'staff_skipped')::int = 1, 'six members, staff skipped: ' || v::text;
  ASSERT (v -> 'teams' ->> 'new')::int = 3 AND (v ->> 'balanced')::int = 1, 'three teams, one balanced: ' || v::text;
  ASSERT a.element = 'water' AND a.slot = 7 AND a.project_name = 'River Lab' AND pg_temp.size(a.id) = 2, 'River Lab';
  -- Water had one live team when Stone Works came up; earth is next in the fixed order.
  ASSERT b.element = 'earth' AND b.slot = 20 AND pg_temp.size(b.id) = 2, 'Stone Works balanced to earth: ' || b.element;
  ASSERT (SELECT element FROM public.hackathon_event_teams WHERE id = (SELECT id FROM ids WHERE name = 'b')) = 'earth',
    'the balanced element is saved on the web team';
  ASSERT c.element = 'air' AND c.slot = 30 AND pg_temp.size(c.id) = 2, 'Wind Farm without the staff-role holder';
  ASSERT pg_temp.team_of(39) IS NULL, 'staff never on a team';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_members WHERE discord_user_id = pg_temp.uid(39)), 'staff never made a member';
  ASSERT (SELECT array_agg(discord_user_id) FROM public.elemental_bot_web_sync_candidates(pg_temp.g_real())) = ARRAY[pg_temp.uid(39)],
    'after the run only the staff-role holder is left to check';
  -- River Lab's channel is made, so roster changes from here flag a reconcile.
  UPDATE public.elemental_teams SET status = 'active', discord_channel_id = pg_temp.chan(1), reconcile_at = NULL,
    applied_roster_version = roster_version WHERE id = a.id;
END $$;

-- A re-run with nothing changed on the web changes nothing.
DO $$
DECLARE
  v_before jsonb := (SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.elemental_teams t);
  v_members jsonb := (SELECT jsonb_agg(to_jsonb(m) - 'updated_at' ORDER BY m.id) FROM public.elemental_members m);
  v_audit bigint := (SELECT count(*) FROM public.elemental_audit);
  v jsonb := pg_temp.run();
BEGIN
  ASSERT (v ->> 'joined')::int = 0 AND (v ->> 'left')::int = 0 AND (v ->> 'renamed')::int = 0 AND (v ->> 'balanced')::int = 0
    AND (v -> 'teams' ->> 'existing')::int = 3 AND NOT (v -> 'members') ? 'new', 'no-op: ' || v::text;
  ASSERT (SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.elemental_teams t) = v_before, 'teams unchanged';
  ASSERT (SELECT jsonb_agg(to_jsonb(m) - 'updated_at' ORDER BY m.id) FROM public.elemental_members m) = v_members, 'members unchanged';
  ASSERT (SELECT count(*) FROM public.elemental_audit) = v_audit, 'nothing audited';
END $$;

-- Join: a new teammate on the web lands on the island team.
DO $$
DECLARE
  a public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'a'));
  v jsonb;
BEGIN
  INSERT INTO ids VALUES ('a3', pg_temp.signup(pg_temp.uid(13), (SELECT id FROM ids WHERE name = 'a')));
  v := pg_temp.run();
  ASSERT (v ->> 'joined')::int = 1, 'one joined: ' || v::text;
  ASSERT pg_temp.team_of(13) = a.id AND pg_temp.size(a.id) = 3, 'on River Lab';
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = a.id) IS NOT NULL, 'channel flagged';
  UPDATE public.elemental_teams SET reconcile_at = NULL, applied_roster_version = roster_version WHERE id = a.id;
END $$;

-- Leave: one River Lab member moves to Stone Works on the web, another goes solo.
DO $$
DECLARE
  a public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'a'));
  b public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'b'));
  v jsonb;
BEGIN
  UPDATE public.hackathon_event_registrations SET team_id = (SELECT id FROM ids WHERE name = 'b')
  WHERE id = (SELECT id FROM ids WHERE name = 'a2');
  UPDATE public.hackathon_event_registrations SET team_id = NULL WHERE id = (SELECT id FROM ids WHERE name = 'a3');
  v := pg_temp.run();
  ASSERT (v ->> 'left')::int = 2 AND (v ->> 'joined')::int = 1, 'two left, one joined elsewhere: ' || v::text;
  ASSERT pg_temp.team_of(12) = b.id, 'the mover is on Stone Works';
  ASSERT pg_temp.team_of(13) IS NULL, 'the solo one is on no team';
  ASSERT pg_temp.size(a.id) = 1 AND pg_temp.size(b.id) = 3, 'sizes';
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = a.id) IS NOT NULL, 'River Lab flagged for the sweep';
  ASSERT (SELECT state FROM public.elemental_team_invites WHERE team_id = a.id AND discord_user_id = pg_temp.uid(12)) = 'cancelled',
    'old invite row closed';
  ASSERT EXISTS (SELECT 1 FROM public.elemental_audit WHERE action = 'web_sync_leave' AND target = a.id::text), 'audited';
END $$;

-- Staff edits stay: a member staff moved onto a team, and a team staff renamed.
DO $$
DECLARE
  a public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'a'));
  c public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'c'));
  v jsonb;
BEGIN
  PERFORM public.elemental_bot_member_move(pg_temp.g_real(), pg_temp.staff(), pg_temp.uid(31), a.slot);
  PERFORM public.elemental_bot_team_rename(pg_temp.g_real(), pg_temp.staff(), c.slot, 'Staff Picked Name');
  UPDATE public.hackathon_event_teams SET name = 'Wind Farm Two' WHERE id = (SELECT id FROM ids WHERE name = 'c');
  v := pg_temp.run();
  ASSERT (v ->> 'left')::int = 0 AND (v ->> 'renamed')::int = 0, 'staff edits kept: ' || v::text;
  ASSERT pg_temp.team_of(31) = a.id, 'the staff move stays';
  ASSERT (SELECT project_name FROM public.elemental_teams WHERE id = c.id) = 'Staff Picked Name', 'the staff name stays';
END $$;

-- Rename: a name the island accepts is applied and flags the rooms; a too-short one becomes ทีม + the name
-- (20261205120000); a refused one changes nothing.
DO $$
DECLARE
  a public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'a'));
  b public.elemental_teams := pg_temp.island((SELECT id FROM ids WHERE name = 'b'));
  v jsonb;
BEGIN
  UPDATE public.elemental_teams SET reconcile_at = NULL, applied_roster_version = roster_version WHERE id = a.id;
  UPDATE public.hackathon_event_teams SET name = '  River   Lab  Two ' WHERE id = (SELECT id FROM ids WHERE name = 'a');
  UPDATE public.hackathon_event_teams SET name = 'ab' WHERE id = (SELECT id FROM ids WHERE name = 'b');
  v := pg_temp.run();
  ASSERT (v ->> 'renamed')::int = 2 AND (v ->> 'bad_name')::int = 0, 'both renamed: ' || v::text;
  ASSERT (SELECT project_name FROM public.elemental_teams WHERE id = a.id) = 'River Lab Two', 'renamed, spaces collapsed';
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = a.id) IS NOT NULL, 'rooms flagged for the rename';
  ASSERT (SELECT project_name FROM public.elemental_teams WHERE id = b.id) = 'ทีม ab', 'too short: ทีม + the name';
  -- A name with a contact in it is refused too.
  UPDATE public.hackathon_event_teams SET name = 'Line me 0812345678' WHERE id = (SELECT id FROM ids WHERE name = 'b');
  v := pg_temp.run();
  ASSERT (v ->> 'renamed')::int = 0 AND (v ->> 'bad_name')::int = 1, 'contact refused and counted: ' || v::text;
  ASSERT (SELECT project_name FROM public.elemental_teams WHERE id = b.id) = 'ทีม ab', 'a refused name changes nothing';
  -- And a second run of the good rename is a no-op.
  ASSERT (SELECT project_name FROM public.elemental_teams WHERE id = a.id) = 'River Lab Two', 'still renamed';
END $$;

-- Staff are never added, however many runs.
DO $$
BEGIN
  PERFORM pg_temp.run();
  ASSERT pg_temp.team_of(39) IS NULL AND NOT EXISTS (
    SELECT 1 FROM public.elemental_members WHERE discord_user_id = pg_temp.uid(39)), 'staff still off the island';
END $$;
