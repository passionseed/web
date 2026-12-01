-- Elemental hackathon (Dec 2026): the bridge from main's sign-ups to the island.
--
-- Founder decision 2026-11-30: paid students reach the island through the
-- PassionSeed account they linked with Discord on their paid page
-- (lib/hackathon/elemental/discordJoin.ts sets
-- hackathon_event_registrations.user_id and discord_user_id), not by typing a
-- /join code. /join codes stay only as a staff fallback.
--
--   elemental_sync_member_from_registration(registration id)
--     Makes the linked Discord account a member of the registration's event
--     edition, tied to the registration's position-1 member row (one sign-up
--     per student on main). Called after every successful Discord link (best
--     effort) and by scripts/elemental/sync-members.ts for a backfill.
--
--   elemental_import_hackathon_team(edition, hackathon team id, ...)
--     Mirrors one of main's hackathon_event_teams into a live elemental_teams
--     row with its synced, paid members on it. Keyed by
--     elemental_teams.hackathon_team_id, so running it again only adds members
--     who synced since. Used by scripts/elemental/import-teams.ts.
--
--   elemental_claim_island_conflict(registration id)
--     Records the island conflict on a sign-up (discord_error) in one
--     conditional update; true only for the call that set it, so the web
--     pings staff once however many Discord callbacks arrive together.
--
--   elemental_paid_role_removals_due(edition), elemental_record_paid_role_removed(...)
--     The Discord accounts whose sign-up stopped being paid and that still
--     need the Paid role taken off; sync-members.ts removes it and records it
--     (elemental_audit 'paid_role_removed'), so it is done once and a failed
--     removal is tried again on the next sync.
--
-- All SECURITY DEFINER, service_role only. They read main's registration
-- tables and write only elemental_* rows, except the conflict claim, which
-- sets discord_error as the web already did. No name, school or contact is
-- read or returned: only ids, states and counts.
--
-- Prod-first apply (AGENTS.md): additive and idempotent, safe to run twice.
-- Needs 20261123130000_hackathon_event_teams.sql,
-- 20261126090000_elemental_discord_link.sql (both on main) and
-- 20261201230000_elemental_core.sql.

ALTER TABLE public.elemental_teams
  ADD COLUMN IF NOT EXISTS hackathon_team_id uuid NULL
    REFERENCES public.hackathon_event_teams (id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS elemental_teams_hackathon_team_key
  ON public.elemental_teams (edition, hackathon_team_id)
  WHERE hackathon_team_id IS NOT NULL;

/** The event edition for a registration's event slug (never a rehearsal), or NULL. */
CREATE OR REPLACE FUNCTION public.elemental__event_edition(p_event_slug text)
RETURNS public.elemental_editions
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT * FROM public.elemental_editions
  WHERE kind = 'event' AND event_slug = p_event_slug AND purged_at IS NULL
  ORDER BY key
  LIMIT 1;
$$;

/**
 * Puts a free, non-staff member on the live mirror of their registration's
 * hackathon team, when one exists and has room (5). Caller holds
 * elemental__lock. Returns true when it moved them.
 */
CREATE OR REPLACE FUNCTION public.elemental__join_mirrored_team(p_member public.elemental_members, p_hackathon_team_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_team public.elemental_teams;
BEGIN
  IF p_hackathon_team_id IS NULL OR p_member.is_staff OR p_member.discord_user_id IS NULL
     OR public.elemental__live_team_of(p_member) IS NOT NULL THEN
    RETURN false;
  END IF;
  SELECT * INTO v_team FROM public.elemental_teams
  WHERE edition = p_member.edition AND hackathon_team_id = p_hackathon_team_id
    AND public.elemental__is_live(status)
  FOR UPDATE;
  IF NOT FOUND OR public.elemental__team_size(v_team.id) >= 5 THEN
    RETURN false;
  END IF;
  UPDATE public.elemental_members
  SET team_id = v_team.id, element_pick = v_team.element, updated_at = now()
  WHERE id = p_member.id;
  INSERT INTO public.elemental_team_invites (team_id, discord_user_id, is_creator, state, responded_at)
  VALUES (v_team.id, p_member.discord_user_id, false, 'accepted', now())
  ON CONFLICT (team_id, discord_user_id) DO UPDATE SET state = 'accepted', responded_at = now();
  -- Someone on this team can no longer join another.
  UPDATE public.elemental_team_invites o SET state = 'cancelled', responded_at = now()
  FROM public.elemental_teams ot
  WHERE o.discord_user_id = p_member.discord_user_id AND o.team_id <> v_team.id
    AND o.state IN ('pending', 'accepted')
    AND ot.id = o.team_id AND ot.edition = p_member.edition AND ot.status = 'pending';
  RETURN true;
END;
$$;

/**
 * The identity bridge. For a PAID registration whose Discord is linked
 * (hackathon_event_registrations.discord_user_id), makes that Discord account
 * a member of the event edition, tied to the registration's position-1
 * member row. No code is used or needed. Never raises for a registration it
 * cannot sync: it says why in state, so callers can run it best effort.
 *
 * Returns {state, member_id, joined_team}. state:
 *   new        a member row was made
 *   existing   already a member with this Discord account (a repeat)
 *   linked     the Discord account was already a member with no registration
 *              (a staff /el link without one, before is_staff); now tied to it
 *   relinked   the registration's member row now has the newly linked Discord
 *              account (the student linked another Discord on their page)
 *   revoked    the registration is no longer paid (cancelled, refunded): its
 *              member rows were removed, so the island no longer knows them;
 *              a live team they were on gets reconcile_at (the core trigger)
 *              and the bot's sweep drops them from its channel
 *   not_found, no_edition, not_paid, no_discord, no_member_row
 *              nothing changed
 *   staff      the Discord account is a staff account: nothing changed
 *   conflict   the Discord account already holds another registration's
 *              member row, or the new account is already a member: nothing
 *              changed, staff sort it out (/el whois, /el link)
 * joined_team: true when the member was also put on the live mirror of their
 * registration's hackathon team (elemental_import_hackathon_team ran first).
 */
CREATE OR REPLACE FUNCTION public.elemental_sync_member_from_registration(p_registration_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_reg record;
  v_edition public.elemental_editions;
  v_rm uuid;
  v_by_reg public.elemental_members;
  v_by_discord public.elemental_members;
  v_member public.elemental_members;
  v_state text;
  v_joined boolean := false;
  v_revoked integer;
BEGIN
  SELECT r.id, r.event_slug, r.status, r.discord_user_id, r.team_id INTO v_reg
  FROM public.hackathon_event_registrations r WHERE r.id = p_registration_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('state', 'not_found', 'member_id', NULL, 'joined_team', false);
  END IF;
  v_edition := public.elemental__event_edition(v_reg.event_slug);
  IF v_edition.key IS NULL THEN
    RETURN jsonb_build_object('state', 'no_edition', 'member_id', NULL, 'joined_team', false);
  END IF;
  IF v_reg.status <> 'paid' THEN
    -- No longer paid: the island seat goes on this sync. Staff rows are never touched.
    PERFORM public.elemental__lock(v_edition.key);
    WITH gone AS (
      DELETE FROM public.elemental_members em
      USING public.hackathon_event_registration_members rm
      WHERE rm.registration_id = v_reg.id AND em.registration_member_id = rm.id
        AND em.edition = v_edition.key AND NOT em.is_staff
      RETURNING em.id
    )
    SELECT count(*) INTO v_revoked FROM gone;
    IF v_revoked > 0 THEN
      PERFORM public.elemental__audit(v_edition.key, NULL, 'revoke_member', v_reg.id::text,
        jsonb_build_object('members', v_revoked, 'status', v_reg.status));
      RETURN jsonb_build_object('state', 'revoked', 'member_id', NULL, 'joined_team', false);
    END IF;
    RETURN jsonb_build_object('state', 'not_paid', 'member_id', NULL, 'joined_team', false);
  END IF;
  IF NOT coalesce(public.elemental__is_snowflake(v_reg.discord_user_id), false) THEN
    RETURN jsonb_build_object('state', 'no_discord', 'member_id', NULL, 'joined_team', false);
  END IF;
  SELECT m.id INTO v_rm FROM public.hackathon_event_registration_members m
  WHERE m.registration_id = v_reg.id ORDER BY m.position LIMIT 1;
  IF v_rm IS NULL THEN
    RETURN jsonb_build_object('state', 'no_member_row', 'member_id', NULL, 'joined_team', false);
  END IF;

  PERFORM public.elemental__lock(v_edition.key);
  SELECT * INTO v_by_reg FROM public.elemental_members
  WHERE edition = v_edition.key AND registration_member_id = v_rm FOR UPDATE;
  SELECT * INTO v_by_discord FROM public.elemental_members
  WHERE edition = v_edition.key AND discord_user_id = v_reg.discord_user_id FOR UPDATE;

  IF v_by_reg.id IS NOT NULL AND v_by_reg.discord_user_id = v_reg.discord_user_id THEN
    v_member := v_by_reg;
    v_state := 'existing';
  ELSIF v_by_reg.id IS NOT NULL THEN
    IF v_by_discord.id IS NOT NULL THEN
      RETURN jsonb_build_object('state', 'conflict', 'member_id', v_by_reg.id, 'joined_team', false);
    END IF;
    UPDATE public.elemental_members
    SET discord_user_id = v_reg.discord_user_id, updated_at = now()
    WHERE id = v_by_reg.id RETURNING * INTO v_member;
    v_state := 'relinked';
  ELSIF v_by_discord.id IS NOT NULL THEN
    IF v_by_discord.is_staff THEN
      RETURN jsonb_build_object('state', 'staff', 'member_id', v_by_discord.id, 'joined_team', false);
    END IF;
    IF v_by_discord.registration_member_id IS NOT NULL THEN
      RETURN jsonb_build_object('state', 'conflict', 'member_id', v_by_discord.id, 'joined_team', false);
    END IF;
    UPDATE public.elemental_members
    SET registration_member_id = v_rm, updated_at = now()
    WHERE id = v_by_discord.id RETURNING * INTO v_member;
    v_state := 'linked';
  ELSE
    INSERT INTO public.elemental_members (edition, discord_user_id, registration_member_id)
    VALUES (v_edition.key, v_reg.discord_user_id, v_rm)
    RETURNING * INTO v_member;
    v_state := 'new';
  END IF;

  v_joined := public.elemental__join_mirrored_team(v_member, v_reg.team_id);
  IF v_state <> 'existing' OR v_joined THEN
    PERFORM public.elemental__audit(v_edition.key, NULL, 'sync_member', v_member.discord_user_id,
      jsonb_build_object('state', v_state, 'registration_id', v_reg.id, 'joined_team', v_joined));
  END IF;
  RETURN jsonb_build_object('state', v_state, 'member_id', v_member.id, 'joined_team', v_joined);
END;
$$;

/**
 * Mirrors one of main's hackathon teams onto the island. The element is
 * p_element when given (a staff assignment), else the team's own pick
 * (hackathon_event_teams.element); with neither, nothing happens and state
 * is 'no_element' (staff assign one, then run the import again).
 *
 * The team's members are the synced elemental_members of its PAID
 * registrations who are not staff and not on another live team, oldest
 * sign-up first, at most 5. With none, state is 'no_members'.
 * The project name is p_project_name when given, else the team's name; a
 * name the island refuses (3 to 60 characters, no contacts) gives state
 * 'bad_name' and changes nothing.
 * p_candidate_slots: lib/elemental/island/sectors.ts candidateSlots(element, ...),
 * as /el team-create passes; else the lowest free slot.
 * p_staff_ids: Discord ids the import script found holding a staff role
 * (Host, Helper, Mentor, Judge, Safety) in the server. They are staff even
 * without is_staff, so they are never put on a team (counted in
 * skipped_staff).
 *
 * Running it again for a team already mirrored adds members who synced since
 * (state 'existing') and never changes the island team's element, name or
 * slot: after the import those change only through the /el tools. An
 * archived mirror is left alone (state 'archived').
 *
 * Returns {state, team_id, slot, element, added, skipped_teamed, over_cap, skipped_staff,
 * element_differs}. Errors: el:unknown_edition, el:edition_not_event,
 * el:team_not_found, el:wrong_event, el:bad_element, el:island_full.
 * service_role only.
 */
DROP FUNCTION IF EXISTS public.elemental_import_hackathon_team(text, uuid, text, text, integer[]);
CREATE OR REPLACE FUNCTION public.elemental_import_hackathon_team(
  p_edition text, p_hackathon_team_id uuid, p_element text DEFAULT NULL,
  p_project_name text DEFAULT NULL, p_candidate_slots integer[] DEFAULT NULL,
  p_staff_ids text[] DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_edition public.elemental_editions := public.elemental__edition(p_edition);
  v_source public.hackathon_event_teams;
  v_element text;
  v_name text;
  v_team public.elemental_teams;
  v_people text[];
  v_teamed integer;
  v_over integer;
  v_added integer := 0;
  v_m public.elemental_members;
  v_staff text[] := coalesce(p_staff_ids, '{}'::text[]);
  v_skipped_staff integer;
BEGIN
  IF v_edition.kind <> 'event' THEN
    PERFORM public.elemental__fail('edition_not_event');
  END IF;
  SELECT * INTO v_source FROM public.hackathon_event_teams WHERE id = p_hackathon_team_id;
  IF NOT FOUND THEN
    PERFORM public.elemental__fail('team_not_found');
  END IF;
  IF v_source.event_slug IS DISTINCT FROM v_edition.event_slug THEN
    PERFORM public.elemental__fail('wrong_event');
  END IF;

  PERFORM public.elemental__lock(v_edition.key);

  SELECT count(*) INTO v_skipped_staff
  FROM public.elemental_members m
  JOIN public.hackathon_event_registration_members rm ON rm.id = m.registration_member_id
  JOIN public.hackathon_event_registrations reg ON reg.id = rm.registration_id
  WHERE reg.team_id = p_hackathon_team_id AND reg.status = 'paid'
    AND m.edition = v_edition.key AND NOT m.is_staff AND m.discord_user_id = ANY (v_staff);

  -- Already mirrored: add whoever synced since, change nothing else.
  SELECT * INTO v_team FROM public.elemental_teams
  WHERE edition = v_edition.key AND hackathon_team_id = p_hackathon_team_id FOR UPDATE;
  IF FOUND THEN
    IF NOT public.elemental__is_live(v_team.status) THEN
      RETURN jsonb_build_object('state', 'archived', 'team_id', v_team.id, 'slot', v_team.slot,
        'element', v_team.element, 'added', 0, 'skipped_teamed', 0, 'over_cap', 0, 'skipped_staff', v_skipped_staff, 'element_differs', false);
    END IF;
    v_teamed := 0;
    v_over := 0;
    FOR v_m IN
      SELECT m.* FROM public.elemental_members m
      JOIN public.hackathon_event_registration_members rm ON rm.id = m.registration_member_id
      JOIN public.hackathon_event_registrations reg ON reg.id = rm.registration_id
      WHERE reg.team_id = p_hackathon_team_id AND reg.status = 'paid'
        AND m.edition = v_edition.key AND NOT m.is_staff AND m.discord_user_id IS NOT NULL
        AND NOT (m.discord_user_id = ANY (v_staff))
        AND (m.team_id IS DISTINCT FROM v_team.id)
      ORDER BY reg.created_at, reg.id
    LOOP
      IF public.elemental__live_team_of(v_m) IS NOT NULL THEN
        v_teamed := v_teamed + 1;
      ELSIF public.elemental__join_mirrored_team(v_m, p_hackathon_team_id) THEN
        v_added := v_added + 1;
      ELSE
        v_over := v_over + 1;
      END IF;
    END LOOP;
    IF v_added > 0 THEN
      PERFORM public.elemental__audit(v_edition.key, NULL, 'import_team', v_team.id::text,
        jsonb_build_object('hackathon_team_id', p_hackathon_team_id, 'added', v_added));
    END IF;
    RETURN jsonb_build_object('state', 'existing', 'team_id', v_team.id, 'slot', v_team.slot,
      'element', v_team.element, 'added', v_added, 'skipped_teamed', v_teamed, 'over_cap', v_over,
      'skipped_staff', v_skipped_staff, 'element_differs', v_team.element IS DISTINCT FROM coalesce(lower(btrim(p_element)), v_source.element, v_team.element));
  END IF;

  IF p_element IS NOT NULL AND btrim(p_element) <> '' THEN
    v_element := public.elemental__element(p_element);
  ELSIF v_source.element IS NOT NULL THEN
    v_element := public.elemental__element(v_source.element);
  ELSE
    RETURN jsonb_build_object('state', 'no_element', 'team_id', NULL, 'slot', NULL, 'element', NULL,
      'added', 0, 'skipped_teamed', 0, 'over_cap', 0, 'skipped_staff', v_skipped_staff, 'element_differs', false);
  END IF;

  -- Who goes on it: synced, paid, not staff, not on a live team; oldest sign-up first, 5 at most.
  SELECT count(*) INTO v_teamed
  FROM public.elemental_members m
  JOIN public.hackathon_event_registration_members rm ON rm.id = m.registration_member_id
  JOIN public.hackathon_event_registrations reg ON reg.id = rm.registration_id
  WHERE reg.team_id = p_hackathon_team_id AND reg.status = 'paid'
    AND m.edition = v_edition.key AND NOT m.is_staff AND m.discord_user_id IS NOT NULL
    AND public.elemental__live_team_of(m) IS NOT NULL;
  SELECT coalesce(array_agg(x.discord_user_id ORDER BY x.created_at, x.reg_id), '{}'::text[]) INTO v_people
  FROM (
    SELECT m.discord_user_id, reg.created_at, reg.id AS reg_id
    FROM public.elemental_members m
    JOIN public.hackathon_event_registration_members rm ON rm.id = m.registration_member_id
    JOIN public.hackathon_event_registrations reg ON reg.id = rm.registration_id
    WHERE reg.team_id = p_hackathon_team_id AND reg.status = 'paid'
      AND m.edition = v_edition.key AND NOT m.is_staff AND m.discord_user_id IS NOT NULL
      AND NOT (m.discord_user_id = ANY (v_staff))
      AND public.elemental__live_team_of(m) IS NULL
  ) x;
  v_over := greatest(cardinality(v_people) - 5, 0);
  v_people := v_people[1:5];
  IF cardinality(v_people) = 0 THEN
    RETURN jsonb_build_object('state', 'no_members', 'team_id', NULL, 'slot', NULL, 'element', v_element,
      'added', 0, 'skipped_teamed', v_teamed, 'over_cap', 0, 'skipped_staff', v_skipped_staff, 'element_differs', false);
  END IF;

  BEGIN
    v_name := public.elemental__project_name(coalesce(nullif(btrim(p_project_name), ''), v_source.name));
  EXCEPTION WHEN raise_exception THEN
    RETURN jsonb_build_object('state', 'bad_name', 'team_id', NULL, 'slot', NULL, 'element', v_element,
      'added', 0, 'skipped_teamed', v_teamed, 'over_cap', v_over, 'skipped_staff', v_skipped_staff, 'element_differs', false);
  END;

  INSERT INTO public.elemental_teams (edition, project_name, element, status, created_by, created_by_staff, hackathon_team_id)
  VALUES (v_edition.key, v_name, v_element, 'pending', NULL, true, p_hackathon_team_id)
  RETURNING * INTO v_team;
  INSERT INTO public.elemental_team_invites (team_id, discord_user_id, is_creator, state, responded_at)
  SELECT v_team.id, u, false, 'accepted', now() FROM unnest(v_people) AS u;
  PERFORM public.elemental__activate(v_team.id, p_candidate_slots);
  UPDATE public.elemental_members SET element_pick = v_element, updated_at = now()
  WHERE edition = v_edition.key AND team_id = v_team.id;
  SELECT * INTO v_team FROM public.elemental_teams WHERE id = v_team.id;

  PERFORM public.elemental__audit(v_edition.key, NULL, 'import_team', v_team.id::text,
    jsonb_build_object('hackathon_team_id', p_hackathon_team_id, 'element', v_element,
      'members', cardinality(v_people), 'element_from', CASE WHEN p_element IS NOT NULL AND btrim(p_element) <> '' THEN 'staff' ELSE 'team' END));
  RETURN jsonb_build_object('state', 'new', 'team_id', v_team.id, 'slot', v_team.slot, 'element', v_element,
    'added', cardinality(v_people), 'skipped_teamed', v_teamed, 'over_cap', v_over, 'skipped_staff', v_skipped_staff, 'element_differs', false);
END;
$$;

/**
 * The web found that this sign-up's Discord account already holds another
 * sign-up's island seat (elemental_sync_member_from_registration state
 * 'conflict'). Records it as discord_error 'island_conflict' (the paid page
 * shows it from there) in one conditional update, and returns true only for
 * the call that changed the row: two Discord callbacks at once ping staff
 * once. A successful guild join clears discord_error, so a later conflict
 * pings again. service_role only.
 */
CREATE OR REPLACE FUNCTION public.elemental_claim_island_conflict(p_registration_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH claimed AS (
    UPDATE public.hackathon_event_registrations
    SET discord_error = 'island_conflict'
    WHERE id = p_registration_id AND discord_error IS DISTINCT FROM 'island_conflict'
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM claimed);
$$;

/**
 * Whether the Paid role was already taken off p_discord for this sign-up
 * since it was last synced as paid: an elemental_audit 'paid_role_removed'
 * row with no later 'sync_member' row for the sign-up (a sign-up paid again,
 * synced, and stopped again needs it once more).
 */
CREATE OR REPLACE FUNCTION public.elemental__paid_role_removed(p_edition text, p_registration_id uuid, p_discord text)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.elemental_audit a
    WHERE a.edition = p_edition AND a.action = 'paid_role_removed'
      AND a.target = p_discord AND a.detail ->> 'registration_id' = p_registration_id::text
      AND NOT EXISTS (SELECT 1 FROM public.elemental_audit s
                      WHERE s.edition = p_edition AND s.action = 'sync_member'
                        AND s.detail ->> 'registration_id' = p_registration_id::text AND s.at > a.at));
$$;

/**
 * Discord accounts that still hold, or may hold, the Paid role although
 * their sign-up is no longer paid (cancelled, refunded, reopened): a sign-up
 * of the edition's event linked to Discord on its paid page, which is the
 * only way the web gives Paid. Left out: an account that also holds a paid
 * sign-up of the event, one that is a staff member of the edition, and one
 * already done (elemental_record_paid_role_removed).
 * scripts/elemental/sync-members.ts takes the role off, then records it.
 * Ids only. Errors: el:unknown_edition, el:edition_not_event.
 */
CREATE OR REPLACE FUNCTION public.elemental_paid_role_removals_due(p_edition text)
RETURNS TABLE (registration_id uuid, discord_user_id text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_edition public.elemental_editions := public.elemental__edition(p_edition);
BEGIN
  IF v_edition.kind <> 'event' THEN
    PERFORM public.elemental__fail('edition_not_event');
  END IF;
  RETURN QUERY
  SELECT r.id, r.discord_user_id
  FROM public.hackathon_event_registrations r
  WHERE r.event_slug = v_edition.event_slug
    AND r.status <> 'paid'
    AND coalesce(public.elemental__is_snowflake(r.discord_user_id), false)
    AND NOT EXISTS (SELECT 1 FROM public.hackathon_event_registrations p
                    WHERE p.event_slug = r.event_slug AND p.status = 'paid' AND p.discord_user_id = r.discord_user_id)
    AND NOT EXISTS (SELECT 1 FROM public.elemental_members m
                    WHERE m.edition = v_edition.key AND m.discord_user_id = r.discord_user_id AND m.is_staff)
    AND NOT public.elemental__paid_role_removed(v_edition.key, r.id, r.discord_user_id)
  ORDER BY r.created_at, r.id;
END;
$$;

/**
 * sync-members.ts took the Paid role off p_discord_user_id (or found the
 * account no longer in the server) for a sign-up that is no longer paid.
 * Records it in elemental_audit (target the Discord id, detail the
 * registration id: what a purge clears), so it is not done twice. Returns
 * false when it was already recorded. Errors: el:unknown_edition, el:bad_user.
 */
CREATE OR REPLACE FUNCTION public.elemental_record_paid_role_removed(
  p_edition text, p_registration_id uuid, p_discord_user_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_edition public.elemental_editions := public.elemental__edition(p_edition);
BEGIN
  IF NOT coalesce(public.elemental__is_snowflake(p_discord_user_id), false) THEN
    PERFORM public.elemental__fail('bad_user');
  END IF;
  IF public.elemental__paid_role_removed(v_edition.key, p_registration_id, p_discord_user_id) THEN
    RETURN false;
  END IF;
  PERFORM public.elemental__audit(v_edition.key, NULL, 'paid_role_removed', p_discord_user_id,
    jsonb_build_object('registration_id', p_registration_id));
  RETURN true;
END;
$$;

-- Grants, as every elemental migration does for its functions: nothing for
-- PUBLIC, anon, authenticated or elemental_bot; helpers for no one; the
-- entry points for service_role only.
REVOKE ALL ON FUNCTION public.elemental__event_edition(text) FROM PUBLIC, anon, authenticated, elemental_bot, service_role;
REVOKE ALL ON FUNCTION public.elemental__join_mirrored_team(public.elemental_members, uuid) FROM PUBLIC, anon, authenticated, elemental_bot, service_role;
REVOKE ALL ON FUNCTION public.elemental_sync_member_from_registration(uuid) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_sync_member_from_registration(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.elemental_import_hackathon_team(text, uuid, text, text, integer[], text[]) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_import_hackathon_team(text, uuid, text, text, integer[], text[]) TO service_role;
REVOKE ALL ON FUNCTION public.elemental__paid_role_removed(text, uuid, text) FROM PUBLIC, anon, authenticated, elemental_bot, service_role;
REVOKE ALL ON FUNCTION public.elemental_claim_island_conflict(uuid) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_claim_island_conflict(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.elemental_paid_role_removals_due(text) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_paid_role_removals_due(text) TO service_role;
REVOKE ALL ON FUNCTION public.elemental_record_paid_role_removed(text, uuid, text) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_record_paid_role_removed(text, uuid, text) TO service_role;
