-- Elemental bridge (20261201210300, 20261201210400): a paid sign-up whose
-- Discord is linked becomes an island member with no code; main's hackathon
-- teams are mirrored onto the island by their own pick or a staff element.
-- Every id and name here is made up.
\ir helpers.psql
SELECT pg_temp.setup();

-- A one-person paid (or other) sign-up on main, with a linked Discord id (or none), on a hackathon team (or none).
CREATE FUNCTION pg_temp.signup(p_status text, p_discord text, p_team uuid DEFAULT NULL, p_slug text DEFAULT 'elemental-2026')
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  v uuid := pg_temp.reg(p_slug, p_status, 1);
BEGIN
  UPDATE public.hackathon_event_registrations SET discord_user_id = p_discord, team_id = p_team WHERE id = v;
  RETURN v;
END;
$$;
CREATE FUNCTION pg_temp.hteam(p_name text, p_slug text DEFAULT 'elemental-2026') RETURNS uuid LANGUAGE sql AS $$
  INSERT INTO public.hackathon_event_teams (event_slug, name) VALUES (p_slug, p_name) RETURNING id;
$$;
CREATE FUNCTION pg_temp.sync(p_reg uuid) RETURNS text LANGUAGE sql AS $$
  SELECT public.elemental_sync_member_from_registration(p_reg) ->> 'state';
$$;

CREATE TEMP TABLE ids (name text PRIMARY KEY, id uuid);

-- Sync: who becomes a member, and who does not.
DO $$
DECLARE
  v_paid uuid := pg_temp.signup('paid', pg_temp.uid(1));
  v_member uuid;
BEGIN
  ASSERT pg_temp.sync(v_paid) = 'new', 'a paid, linked sign-up becomes a member';
  SELECT id INTO v_member FROM public.elemental_members WHERE edition = 'elemental-2026' AND discord_user_id = pg_temp.uid(1);
  ASSERT v_member IS NOT NULL, 'member row';
  ASSERT (SELECT registration_member_id FROM public.elemental_members WHERE id = v_member) = pg_temp.member_row(v_paid, 1),
    'tied to the position-1 member row';
  ASSERT (SELECT claim_id FROM public.elemental_members WHERE id = v_member) IS NULL, 'no code is used';
  ASSERT pg_temp.sync(v_paid) = 'existing', 'a repeat is a no-op';
  ASSERT (SELECT count(*) FROM public.elemental_members WHERE edition = 'elemental-2026') = 1, 'still one member';
  -- The bot sees them as a member straight away (what /join would have returned).
  ASSERT public.elemental_bot_member_get(pg_temp.g_real(), pg_temp.uid(1)) IS NOT NULL, 'bot sees the member';

  ASSERT pg_temp.sync(pg_temp.signup('pending', pg_temp.uid(2))) = 'not_paid', 'pending: no member';
  ASSERT pg_temp.sync(pg_temp.signup('review', pg_temp.uid(3))) = 'not_paid', 'review: no member';
  ASSERT pg_temp.sync(pg_temp.signup('cancelled', pg_temp.uid(4))) = 'not_paid', 'cancelled: no member';
  -- Email-code sign-in: an account but no Discord.
  ASSERT pg_temp.sync(pg_temp.signup('paid', NULL)) = 'no_discord', 'no Discord: no member';
  ASSERT pg_temp.sync(pg_temp.signup('paid', 'not-a-snowflake')) = 'no_discord', 'bad Discord id: no member';
  ASSERT pg_temp.sync(pg_temp.signup('paid', pg_temp.uid(5), NULL, 'some-other-event')) = 'no_edition', 'other event: no member';
  ASSERT pg_temp.sync('00000000-0000-4000-8000-000000000000') = 'not_found', 'unknown registration';
  ASSERT (SELECT count(*) FROM public.elemental_members WHERE edition = 'elemental-2026') = 1, 'none of those made a member';
  INSERT INTO ids VALUES ('paid1', v_paid);
END $$;

-- Relink, conflict, staff, and a member who claimed a code first.
DO $$
DECLARE
  v_paid uuid := (SELECT id FROM ids WHERE name = 'paid1');
  v_other uuid;
  v_code_reg uuid;
  v_code text;
BEGIN
  -- The student links a different Discord account on their page: the member row follows it.
  UPDATE public.hackathon_event_registrations SET discord_user_id = pg_temp.uid(6) WHERE id = v_paid;
  ASSERT pg_temp.sync(v_paid) = 'relinked', 'relinked';
  ASSERT public.elemental_bot_member_get(pg_temp.g_real(), pg_temp.uid(6)) IS NOT NULL, 'new account is the member';
  ASSERT public.elemental_bot_member_get(pg_temp.g_real(), pg_temp.uid(1)) IS NULL, 'old account is not';

  -- A second sign-up linked to the same Discord account: refused, nothing written.
  v_other := pg_temp.signup('paid', pg_temp.uid(6));
  ASSERT pg_temp.sync(v_other) = 'conflict', 'one Discord, two sign-ups';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_members WHERE registration_member_id = pg_temp.member_row(v_other, 1)), 'no row';

  -- A staff account is never made a student member.
  PERFORM public.elemental_bot_staff_link(pg_temp.g_real(), pg_temp.staff(), pg_temp.uid(50), NULL, NULL);
  ASSERT pg_temp.sync(pg_temp.signup('paid', pg_temp.uid(50))) = 'staff', 'staff account';
  ASSERT (SELECT registration_member_id FROM public.elemental_members WHERE discord_user_id = pg_temp.uid(50)) IS NULL, 'staff untouched';

  -- The staff fallback: a /join code claimed first, then the page link: the same member.
  v_code_reg := pg_temp.signup('paid', NULL);
  v_code := (public.elemental__insert_claim('elemental-2026', 'member', pg_temp.member_row(v_code_reg, 1))).code;
  PERFORM public.elemental_bot_claim(pg_temp.g_real(), v_code, pg_temp.uid(7));
  UPDATE public.hackathon_event_registrations SET discord_user_id = pg_temp.uid(7) WHERE id = v_code_reg;
  ASSERT pg_temp.sync(v_code_reg) = 'existing', 'code first, then link';
  -- And the other way: a member from the page cannot also claim a code for themselves.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_claim(%L, %L, %L)', pg_temp.g_real(),
    (public.elemental__insert_claim('elemental-2026', 'member', pg_temp.member_row(pg_temp.signup('paid', NULL), 1))).code,
    pg_temp.uid(6)), 'already_claimed');
END $$;

-- The team's element: a soft preference any member (or staff) may change at any time; the last one wins.
DO $$
DECLARE
  v_team uuid := pg_temp.hteam('River Lab');
  v jsonb;
BEGIN
  INSERT INTO ids VALUES ('river', v_team);
  v := public.elemental_set_team_element(v_team, 'Water', 'team');
  ASSERT v ->> 'state' = 'set' AND v ->> 'element' = 'water', 'first pick';
  v := public.elemental_set_team_element(v_team, 'fire', 'team');
  ASSERT v ->> 'state' = 'set' AND v ->> 'element' = 'fire' AND v ->> 'previous' = 'water', 'a member changes it';
  ASSERT public.elemental_set_team_element(v_team, 'fire', 'team') ->> 'state' = 'same', 'same pick';
  v := public.elemental_set_team_element(v_team, 'earth', 'staff');
  ASSERT v ->> 'state' = 'set' AND v ->> 'set_by' = 'staff', 'staff set it';
  ASSERT public.elemental_set_team_element(v_team, 'water', 'team') ->> 'set_by' = 'team', 'and a member may change it back';
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_set_team_element(%L, %L, %L)', v_team, 'lava', 'team'), 'bad_element');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_set_team_element(%L, %L, %L)', v_team, 'fire', 'parent'), 'bad_actor');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_set_team_element(%L, %L, %L)',
    '00000000-0000-4000-8000-000000000000', 'fire', 'team'), 'team_not_found');
  PERFORM pg_temp.expect_error(format('UPDATE public.hackathon_event_teams SET element = %L, element_set_by = %L WHERE id = %L',
    'lava', 'team', v_team), '23514');
END $$;

-- Import: a team with its pick goes live with its synced, paid members; again adds only late syncs.
DO $$
DECLARE
  v_team uuid := (SELECT id FROM ids WHERE name = 'river');
  a uuid := pg_temp.signup('paid', pg_temp.uid(11), v_team);
  b uuid := pg_temp.signup('paid', pg_temp.uid(12), v_team);
  c uuid := pg_temp.signup('pending', pg_temp.uid(13), v_team);
  d uuid := pg_temp.signup('paid', NULL, v_team);
  v jsonb;
  v_island uuid;
BEGIN
  PERFORM pg_temp.sync(a);
  PERFORM pg_temp.sync(b);
  PERFORM pg_temp.sync(c);
  v := public.elemental_import_hackathon_team('elemental-2026', v_team, NULL, NULL, ARRAY[7, 8]);
  ASSERT v ->> 'state' = 'new', 'imported: ' || v::text;
  ASSERT v ->> 'element' = 'water' AND (v ->> 'slot')::int = 7 AND (v ->> 'added')::int = 2, 'element, slot, members: ' || v::text;
  v_island := (v ->> 'team_id')::uuid;
  ASSERT (SELECT status FROM public.elemental_teams WHERE id = v_island) = 'channel_pending', 'live, waiting for its channel';
  ASSERT (SELECT hackathon_team_id FROM public.elemental_teams WHERE id = v_island) = v_team, 'keyed by the hackathon team';
  ASSERT (SELECT project_name FROM public.elemental_teams WHERE id = v_island) = 'River Lab', 'name from main';
  ASSERT (SELECT count(*) FROM public.elemental_members WHERE team_id = v_island) = 2, 'only paid, synced members';
  ASSERT (SELECT bool_and(element_pick = 'water') FROM public.elemental_members WHERE team_id = v_island), 'element pick follows';
  -- The bot's sweep finds it and makes the channel.
  ASSERT EXISTS (SELECT 1 FROM public.elemental_bot_teams_channel_pending(pg_temp.g_real()) p WHERE p.team_id = v_island), 'channel sweep';

  -- Again: nothing new.
  v := public.elemental_import_hackathon_team('elemental-2026', v_team, NULL, NULL, ARRAY[7, 8]);
  ASSERT v ->> 'state' = 'existing' AND (v ->> 'added')::int = 0 AND (v ->> 'team_id')::uuid = v_island, 'repeat: ' || v::text;
  ASSERT (SELECT count(*) FROM public.elemental_teams WHERE hackathon_team_id = v_team) = 1, 'one mirror';

  -- d links Discord on opening night: syncing puts them straight on the mirror.
  UPDATE public.hackathon_event_registrations SET discord_user_id = pg_temp.uid(14) WHERE id = d;
  v := public.elemental_sync_member_from_registration(d);
  ASSERT v ->> 'state' = 'new' AND (v ->> 'joined_team')::boolean, 'late link joins the team: ' || v::text;
  ASSERT (SELECT count(*) FROM public.elemental_members WHERE team_id = v_island) = 3, 'three now';

  -- c pays later and is synced (the backfill script): straight onto the mirror.
  UPDATE public.hackathon_event_registrations SET status = 'paid' WHERE id = c;
  ASSERT (public.elemental_sync_member_from_registration(c) ->> 'joined_team')::boolean, 'paid later joins';
  ASSERT (SELECT count(*) FROM public.elemental_members WHERE team_id = v_island) = 4, 'four now';
  -- A member synced before the mirror existed but left off it (here: taken off by hand) is added by the next import.
  UPDATE public.elemental_members SET team_id = NULL WHERE discord_user_id = pg_temp.uid(13);
  v := public.elemental_import_hackathon_team('elemental-2026', v_team);
  ASSERT v ->> 'state' = 'existing' AND (v ->> 'added')::int = 1, 'import adds them: ' || v::text;

  -- Staff change the element with /el afterwards: the import leaves it, and says it differs.
  PERFORM public.elemental_bot_team_set_element(pg_temp.g_real(), pg_temp.staff(), 7, 'fire', ARRAY[20]);
  PERFORM public.elemental_set_team_element(v_team, 'air', 'staff');
  v := public.elemental_import_hackathon_team('elemental-2026', v_team);
  ASSERT v ->> 'element' = 'fire' AND (v ->> 'element_differs')::boolean, 'element never changed by import: ' || v::text;
END $$;

-- Import: no element, staff element, no members, bad names, other events, the cap.
DO $$
DECLARE
  t_none uuid := pg_temp.hteam('Unpicked Team');
  t_empty uuid := pg_temp.hteam('Nobody Synced');
  t_short uuid := pg_temp.hteam('AB');
  t_big uuid := pg_temp.hteam('Big Team');
  t_other uuid := pg_temp.hteam('Elsewhere', 'some-other-event');
  v jsonb;
  k integer;
BEGIN
  PERFORM pg_temp.sync(pg_temp.signup('paid', pg_temp.uid(21), t_none));
  v := public.elemental_import_hackathon_team('elemental-2026', t_none);
  ASSERT v ->> 'state' = 'no_element', 'no pick, no staff element: ' || v::text;
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_teams WHERE hackathon_team_id = t_none), 'not mirrored';
  ASSERT EXISTS (SELECT 1 FROM public.elemental_bot_unteamed(pg_temp.g_real()) u WHERE u.discord_user_id = pg_temp.uid(21)),
    'its member stays in /el unteamed';
  v := public.elemental_import_hackathon_team('elemental-2026', t_none, 'aether');
  ASSERT v ->> 'state' = 'new' AND v ->> 'element' = 'aether', 'staff element: ' || v::text;
  ASSERT (SELECT element FROM public.hackathon_event_teams WHERE id = t_none) IS NULL, 'import does not write main''s pick';

  PERFORM public.elemental_set_team_element(t_empty, 'earth', 'team');
  PERFORM pg_temp.signup('paid', NULL, t_empty);
  ASSERT public.elemental_import_hackathon_team('elemental-2026', t_empty) ->> 'state' = 'no_members', 'nobody synced';

  PERFORM public.elemental_set_team_element(t_short, 'air', 'team');
  PERFORM pg_temp.sync(pg_temp.signup('paid', pg_temp.uid(22), t_short));
  ASSERT public.elemental_import_hackathon_team('elemental-2026', t_short) ->> 'state' = 'bad_name', 'name too short';
  ASSERT public.elemental_import_hackathon_team('elemental-2026', t_short, NULL, 'AB Crew') ->> 'state' = 'new', 'staff name';

  PERFORM public.elemental_set_team_element(t_big, 'earth', 'team');
  FOR k IN 31 .. 36 LOOP
    PERFORM pg_temp.sync(pg_temp.signup('paid', pg_temp.uid(k), t_big));
  END LOOP;
  v := public.elemental_import_hackathon_team('elemental-2026', t_big);
  ASSERT (v ->> 'added')::int = 5 AND (v ->> 'over_cap')::int = 1, 'five at most: ' || v::text;

  PERFORM pg_temp.expect_error(format('SELECT public.elemental_import_hackathon_team(%L, %L, %L)', 'elemental-2026', t_other, 'fire'), 'wrong_event');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_import_hackathon_team(%L, %L, %L)', 'elemental-dryrun', t_big, 'fire'), 'edition_not_event');
  -- A bad element is refused for a new mirror; an existing mirror never reads it.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_import_hackathon_team(%L, %L, %L)', 'elemental-2026', pg_temp.hteam('Lava Lab'), 'lava'), 'bad_element');
  ASSERT public.elemental_import_hackathon_team('elemental-2026', t_big, 'lava') ->> 'state' = 'existing', 'existing ignores the element';
END $$;

-- Review fixes: a relink or a late member flags the team channel for the sweep;
-- a sign-up that stops being paid loses its seat; staff role holders are never imported.
DO $$
DECLARE
  v_team uuid := pg_temp.hteam('Reed Lab');
  a uuid := pg_temp.signup('paid', pg_temp.uid(61), v_team);
  b uuid := pg_temp.signup('paid', pg_temp.uid(62), v_team);
  c uuid;
  v jsonb;
  v_island uuid;
  v_seen timestamptz;
  v_staff_team uuid := pg_temp.hteam('Staff Mix Lab');
  s1 uuid := pg_temp.signup('paid', pg_temp.uid(71), v_staff_team);
  s2 uuid := pg_temp.signup('paid', pg_temp.uid(72), v_staff_team);
  s3 uuid := pg_temp.signup('paid', pg_temp.uid(73), v_staff_team);
BEGIN
  PERFORM pg_temp.sync(a);
  PERFORM pg_temp.sync(b);
  v := public.elemental_import_hackathon_team('elemental-2026', v_team, 'earth');
  v_island := (v ->> 'team_id')::uuid;
  ASSERT v ->> 'state' = 'new' AND (v ->> 'skipped_staff')::integer = 0, 'imported: ' || v::text;
  -- No channel yet: nothing to reconcile, the sweep lists it as channel_pending.
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = v_island) IS NULL, 'no flag before a channel';
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), v_island, pg_temp.chan(61));
  ASSERT (SELECT status FROM public.elemental_teams WHERE id = v_island) = 'active', 'active';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_teams_channel_pending(pg_temp.g_real()) p WHERE p.team_id = v_island),
    'an active team with no change is not swept';

  -- The student links another Discord account: the old account's overwrite must go.
  UPDATE public.hackathon_event_registrations SET discord_user_id = pg_temp.uid(63) WHERE id = a;
  ASSERT pg_temp.sync(a) = 'relinked', 'relinked';
  v_seen := (SELECT reconcile_at FROM public.elemental_teams WHERE id = v_island);
  ASSERT v_seen IS NOT NULL, 'a relink flags the channel';
  ASSERT (public.elemental_bot_team_get(pg_temp.g_real(), v_island) ->> 'reconcile_at') IS NOT NULL, 'the bot sees the flag';
  ASSERT public.elemental_bot_team_get(pg_temp.g_real(), v_island) -> 'member_ids' ? pg_temp.uid(63), 'new account on the team';
  ASSERT NOT (public.elemental_bot_team_get(pg_temp.g_real(), v_island) -> 'member_ids' ? pg_temp.uid(61)), 'old account gone';
  ASSERT EXISTS (SELECT 1 FROM public.elemental_bot_teams_channel_pending(pg_temp.g_real()) p WHERE p.team_id = v_island),
    'the sweep picks up a flagged active team';
  -- A sync that read an older flag does not clear a newer one; the one that read it does.
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), v_island, pg_temp.chan(61), v_seen - interval '1 second');
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = v_island) IS NOT NULL, 'an older read keeps the flag';
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), v_island, pg_temp.chan(61));
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = v_island) IS NOT NULL, 'no read time keeps the flag';
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), v_island, pg_temp.chan(61), v_seen);
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = v_island) IS NULL, 'cleared by the sync that saw it';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_teams_channel_pending(pg_temp.g_real()) p WHERE p.team_id = v_island), 'swept';

  -- A member added after the channel exists flags it too.
  c := pg_temp.signup('paid', pg_temp.uid(64), v_team);
  v := public.elemental_sync_member_from_registration(c);
  ASSERT v ->> 'state' = 'new' AND (v ->> 'joined_team')::boolean, 'late member joins the mirror: ' || v::text;
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = v_island) IS NOT NULL, 'a late member flags the channel';
  UPDATE public.elemental_teams SET reconcile_at = NULL WHERE id = v_island;

  -- A sign-up that stops being paid loses its island seat on the next sync, and its team channel is flagged.
  UPDATE public.hackathon_event_registrations SET status = 'cancelled' WHERE id = b;
  ASSERT pg_temp.sync(b) = 'revoked', 'revoked';
  ASSERT public.elemental_bot_member_get(pg_temp.g_real(), pg_temp.uid(62)) IS NULL, 'no longer a member';
  ASSERT NOT (public.elemental_bot_team_get(pg_temp.g_real(), v_island) -> 'member_ids' ? pg_temp.uid(62)), 'off the team';
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = v_island) IS NOT NULL, 'revoking flags the channel';
  ASSERT EXISTS (SELECT 1 FROM public.elemental_audit a WHERE a.action = 'revoke_member' AND a.target = b::text), 'audited';
  ASSERT pg_temp.sync(b) = 'not_paid', 'a second sync has nothing left to revoke';
  -- Paid again: a fresh seat.
  UPDATE public.hackathon_event_registrations SET status = 'paid' WHERE id = b;
  ASSERT pg_temp.sync(b) = 'new', 'paid again';
  -- A staff row is never removed by a revoke.
  UPDATE public.hackathon_event_registrations SET status = 'cancelled' WHERE id = b;
  UPDATE public.elemental_members SET team_id = NULL, is_staff = true WHERE discord_user_id = pg_temp.uid(62);
  ASSERT pg_temp.sync(b) = 'not_paid', 'staff row untouched';
  ASSERT EXISTS (SELECT 1 FROM public.elemental_members WHERE discord_user_id = pg_temp.uid(62)), 'staff row kept';

  -- Someone the import script found holding a staff role in Discord is never imported as a student.
  PERFORM pg_temp.sync(s1);
  PERFORM pg_temp.sync(s2);
  PERFORM pg_temp.sync(s3);
  v := public.elemental_import_hackathon_team('elemental-2026', v_staff_team, 'air', NULL, NULL, ARRAY[pg_temp.uid(72)]);
  ASSERT v ->> 'state' = 'new' AND (v ->> 'added')::integer = 2 AND (v ->> 'skipped_staff')::integer = 1, 'staff skipped: ' || v::text;
  ASSERT NOT (public.elemental_bot_team_get(pg_temp.g_real(), (v ->> 'team_id')::uuid) -> 'member_ids' ? pg_temp.uid(72)), 'not on the team';
  v := public.elemental_import_hackathon_team('elemental-2026', v_staff_team, NULL, NULL, NULL, ARRAY[pg_temp.uid(72)]);
  ASSERT v ->> 'state' = 'existing' AND (v ->> 'added')::integer = 0 AND (v ->> 'skipped_staff')::integer = 1, 'still skipped: ' || v::text;
END $$;

-- Grants: service_role only; never the bot, never the browser.
DO $$
DECLARE
  s text;
BEGIN
  FOREACH s IN ARRAY ARRAY[
    'public.elemental_sync_member_from_registration(uuid)',
    'public.elemental_import_hackathon_team(text,uuid,text,text,integer[],text[])',
    'public.elemental_set_team_element(uuid,text,text)'] LOOP
    ASSERT has_function_privilege('service_role', s::regprocedure, 'EXECUTE'), 'service_role on ' || s;
    ASSERT NOT has_function_privilege('elemental_bot', s::regprocedure, 'EXECUTE'), 'elemental_bot on ' || s;
    ASSERT NOT has_function_privilege('anon', s::regprocedure, 'EXECUTE'), 'anon on ' || s;
    ASSERT NOT has_function_privilege('authenticated', s::regprocedure, 'EXECUTE'), 'authenticated on ' || s;
  END LOOP;
  FOREACH s IN ARRAY ARRAY['public.elemental__event_edition(text)', 'public.elemental__join_mirrored_team(public.elemental_members,uuid)'] LOOP
    ASSERT NOT has_function_privilege('service_role', s::regprocedure, 'EXECUTE'), 'helper for service_role: ' || s;
  END LOOP;
END $$;
