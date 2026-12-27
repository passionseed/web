-- Elemental: the bot mirrors web team changes onto the island by itself.
--
-- NOT APPLIED. Needs Big's go and a `supabase db push` by the release lead.
-- The bot calls these every 30 minutes until web team changes close
-- (ELEMENTAL.teamChangeClosesAt, Sat 5 Dec 10:00 Bangkok), unless
-- ELEMENTAL_WEB_SYNC=off (bot/src/elemental/webTeamSync.ts). Founder go:
-- Big, 2026-12-04.
--
-- Until now staff ran scripts/elemental/sync-members.ts and import-teams.ts by
-- hand with the admin URL. These two functions do the same as the elemental_bot
-- role, plus what the import never did:
--
--   elemental_bot_web_sync_candidates(guild)
--     The Discord ids the sync could put on a team (paid, linked sign-ups on a
--     web team who are not on that team's island mirror yet). The bot reads
--     their roles (staffcheck.ts) and passes back the staff among them.
--
--   elemental_bot_web_team_sync(guild, staff ids, slots per element)
--     1. Members: elemental_sync_member_from_registration for every paid,
--        linked sign-up (and every unpaid one that still holds a seat, which
--        revokes it), as sync-members.ts does. Sign-ups whose Discord holds a
--        staff role are skipped: never a student member through the sync.
--     2. Leaves: a member on a live mirror whose sign-up is no longer on that
--        web team comes off it (team flagged, so the bot's sweep removes their
--        channel access). Only members the import or sync put there: never
--        staff rows, members with no sign-up, or anyone staff moved onto the
--        team with /el team-move-member (audit 'member_move').
--     3. Renames: a mirror whose web team name changed takes the new name when
--        the island accepts it (elemental__project_name: 3 to 60 characters, no
--        contacts), and is flagged so the bot renames its rooms. A refused name
--        changes nothing (counted). A team staff renamed with /el team-rename
--        (audit 'team_rename') keeps the staff name.
--     4. Teams: elemental_import_hackathon_team for every web team with a
--        paid, linked sign-up, as import-teams.ts does. A new team with no
--        element gets the balanced one (the element with the fewest live
--        island teams, ties in the fixed order), saved on the web team too
--        (elemental_set_team_element 'staff'), as the import's --dry-run
--        proposal and --elements do. An existing mirror's element is never
--        changed here: students change it from the room panel.
--     Returns counts only.
--
-- Additive and idempotent: two new functions (CREATE OR REPLACE), granted to
-- elemental_bot only. Running the sync again with nothing changed on the web
-- changes nothing.

CREATE OR REPLACE FUNCTION public.elemental_bot_web_sync_candidates(p_guild_id text)
RETURNS TABLE (discord_user_id text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_edition public.elemental_editions := public.elemental__edition(v_settings.edition);
BEGIN
  IF v_edition.kind <> 'event' THEN
    RETURN;
  END IF;
  RETURN QUERY
  SELECT DISTINCT r.discord_user_id
  FROM public.hackathon_event_registrations r
  WHERE r.event_slug = v_edition.event_slug AND r.status = 'paid' AND r.team_id IS NOT NULL
    AND coalesce(public.elemental__is_snowflake(r.discord_user_id), false)
    AND NOT EXISTS (
      SELECT 1 FROM public.elemental_members m
      JOIN public.elemental_teams t ON t.id = m.team_id
      WHERE m.edition = v_edition.key AND m.discord_user_id = r.discord_user_id
        AND t.hackathon_team_id = r.team_id AND public.elemental__is_live(t.status))
    AND NOT EXISTS (
      SELECT 1 FROM public.elemental_members s
      WHERE s.edition = v_edition.key AND s.discord_user_id = r.discord_user_id AND s.is_staff);
END;
$$;

CREATE OR REPLACE FUNCTION public.elemental_bot_web_team_sync(
  p_guild_id text, p_staff_ids text[] DEFAULT NULL, p_slots jsonb DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_edition public.elemental_editions := public.elemental__edition(v_settings.edition);
  v_staff text[] := coalesce(p_staff_ids, '{}'::text[]);
  v_row record;
  v_team public.elemental_teams;
  v_out jsonb;
  v_state text;
  v_name text;
  v_element text;
  v_slots integer[];
  v_left integer;
  c_members jsonb := '{}'::jsonb;
  c_staff_skipped integer := 0;
  c_joined integer := 0;
  c_left integer := 0;
  c_renamed integer := 0;
  c_bad_name integer := 0;
  c_teams jsonb := '{}'::jsonb;
  c_added integer := 0;
  c_balanced integer := 0;
BEGIN
  IF EXISTS (SELECT 1 FROM unnest(v_staff) AS x WHERE NOT coalesce(public.elemental__is_snowflake(x), false)) THEN
    PERFORM public.elemental__fail('bad_user');
  END IF;
  IF v_edition.kind <> 'event' THEN
    RETURN jsonb_build_object('state', 'not_event');
  END IF;
  PERFORM public.elemental__lock(v_edition.key);

  -- 1. Members (sync-members.ts): paid and linked, or unpaid and still holding a seat.
  FOR v_row IN
    SELECT r.id, r.discord_user_id
    FROM public.hackathon_event_registrations r
    WHERE r.event_slug = v_edition.event_slug
      AND ((r.status = 'paid' AND r.discord_user_id IS NOT NULL) OR (r.status <> 'paid' AND EXISTS (
        SELECT 1 FROM public.hackathon_event_registration_members rm
        JOIN public.elemental_members em ON em.registration_member_id = rm.id
        WHERE rm.registration_id = r.id AND em.edition = v_edition.key AND NOT em.is_staff)))
    ORDER BY r.created_at, r.id
  LOOP
    IF v_row.discord_user_id = ANY (v_staff) THEN
      c_staff_skipped := c_staff_skipped + 1;
      CONTINUE;
    END IF;
    v_out := public.elemental_sync_member_from_registration(v_row.id);
    v_state := coalesce(v_out ->> 'state', 'not_found');
    c_members := jsonb_set(c_members, ARRAY[v_state], to_jsonb(coalesce((c_members ->> v_state)::integer, 0) + 1));
    IF coalesce((v_out ->> 'joined_team')::boolean, false) THEN
      c_joined := c_joined + 1;
    END IF;
  END LOOP;

  -- 2. Leaves: off a live mirror when the sign-up is no longer on that web team.
  FOR v_team IN
    SELECT t.* FROM public.elemental_teams t
    WHERE t.edition = v_edition.key AND t.hackathon_team_id IS NOT NULL AND public.elemental__is_live(t.status)
    ORDER BY t.slot
    FOR UPDATE
  LOOP
    WITH gone AS (
      UPDATE public.elemental_members m
      SET team_id = NULL, updated_at = now()
      FROM public.hackathon_event_registration_members rm, public.hackathon_event_registrations reg
      WHERE m.team_id = v_team.id AND m.edition = v_edition.key AND NOT m.is_staff
        AND rm.id = m.registration_member_id AND reg.id = rm.registration_id
        AND reg.team_id IS DISTINCT FROM v_team.hackathon_team_id
        AND NOT EXISTS (
          SELECT 1 FROM public.elemental_audit a
          WHERE a.edition = v_edition.key AND a.action = 'member_move'
            AND a.target = m.discord_user_id AND a.detail ->> 'to' = v_team.id::text)
      RETURNING m.discord_user_id
    ), cancelled AS (
      UPDATE public.elemental_team_invites i SET state = 'cancelled', responded_at = now()
      FROM gone WHERE i.team_id = v_team.id AND i.discord_user_id = gone.discord_user_id AND i.state <> 'cancelled'
      RETURNING i.id
    )
    SELECT count(*) INTO v_left FROM gone;
    IF v_left > 0 THEN
      c_left := c_left + v_left;
      PERFORM public.elemental__audit(v_edition.key, NULL, 'web_sync_leave', v_team.id::text,
        jsonb_build_object('hackathon_team_id', v_team.hackathon_team_id, 'members', v_left));
    END IF;
  END LOOP;

  -- 3. Renames: the web team's name, when the island accepts it and staff did not rename the team.
  FOR v_row IN
    SELECT t.id, t.project_name, t.status, t.discord_channel_id, h.name AS web_name
    FROM public.elemental_teams t
    JOIN public.hackathon_event_teams h ON h.id = t.hackathon_team_id
    WHERE t.edition = v_edition.key AND public.elemental__is_live(t.status)
      AND NOT EXISTS (
        SELECT 1 FROM public.elemental_audit a
        WHERE a.edition = v_edition.key AND a.action = 'team_rename' AND a.target = t.id::text)
    ORDER BY t.slot
  LOOP
    BEGIN
      v_name := public.elemental__project_name(v_row.web_name);
    EXCEPTION WHEN raise_exception THEN
      v_name := NULL;
    END;
    IF v_name IS NULL THEN
      -- Counted only while it differs from what the island shows (an import --name stays).
      IF btrim(coalesce(v_row.web_name, '')) IS DISTINCT FROM v_row.project_name THEN
        c_bad_name := c_bad_name + 1;
      END IF;
      CONTINUE;
    END IF;
    IF v_name = v_row.project_name THEN
      CONTINUE;
    END IF;
    UPDATE public.elemental_teams
    SET project_name = v_name, updated_at = now(),
        reconcile_at = CASE WHEN status = 'active' AND discord_channel_id IS NOT NULL THEN coalesce(reconcile_at, now()) ELSE reconcile_at END
    WHERE id = v_row.id;
    c_renamed := c_renamed + 1;
    PERFORM public.elemental__audit(v_edition.key, NULL, 'web_sync_rename', v_row.id::text, '{}'::jsonb);
  END LOOP;

  -- 4. Teams (import-teams.ts): new mirrors, and members who synced or moved since.
  FOR v_row IN
    SELECT h.id, h.element
    FROM public.hackathon_event_teams h
    WHERE h.event_slug = v_edition.event_slug
      AND EXISTS (SELECT 1 FROM public.hackathon_event_registrations r
                  WHERE r.team_id = h.id AND r.status = 'paid' AND r.discord_user_id IS NOT NULL)
    ORDER BY h.created_at, h.id
  LOOP
    v_element := v_row.element;
    v_slots := CASE WHEN v_element IS NULL THEN NULL
      ELSE ARRAY(SELECT jsonb_array_elements_text(coalesce(p_slots -> v_element, '[]'::jsonb))::integer) END;
    v_out := public.elemental_import_hackathon_team(v_edition.key, v_row.id, NULL, NULL, v_slots, v_staff);
    IF v_out ->> 'state' = 'no_element' THEN
      -- The balanced element: fewest live island teams, ties in the fixed order.
      SELECT e INTO v_element
      FROM unnest(public.elemental__elements()) WITH ORDINALITY AS u(e, o)
      ORDER BY (SELECT count(*) FROM public.elemental_teams t
                WHERE t.edition = v_edition.key AND t.element = u.e AND public.elemental__is_live(t.status)), o
      LIMIT 1;
      v_slots := ARRAY(SELECT jsonb_array_elements_text(coalesce(p_slots -> v_element, '[]'::jsonb))::integer);
      v_out := public.elemental_import_hackathon_team(v_edition.key, v_row.id, v_element, NULL, v_slots, v_staff);
      IF v_out ->> 'state' = 'new' THEN
        PERFORM public.elemental_set_team_element(v_row.id, v_element, 'staff');
        c_balanced := c_balanced + 1;
      END IF;
    END IF;
    v_state := coalesce(v_out ->> 'state', 'unknown');
    c_teams := jsonb_set(c_teams, ARRAY[v_state], to_jsonb(coalesce((c_teams ->> v_state)::integer, 0) + 1));
    IF v_state = 'existing' THEN
      c_added := c_added + coalesce((v_out ->> 'added')::integer, 0);
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'state', 'ok',
    'members', c_members,
    'staff_skipped', c_staff_skipped,
    'joined', c_joined + c_added,
    'left', c_left,
    'renamed', c_renamed,
    'bad_name', c_bad_name,
    'teams', c_teams,
    'balanced', c_balanced);
END;
$$;

REVOKE ALL ON FUNCTION public.elemental_bot_web_sync_candidates(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_web_sync_candidates(text) TO elemental_bot;
REVOKE ALL ON FUNCTION public.elemental_bot_web_team_sync(text, text[], jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_web_team_sync(text, text[], jsonb) TO elemental_bot;
