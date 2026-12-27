-- Elemental (Dec 2026): one private whiteboard per team. Follows
-- 20261201230100_elemental_testers_canvas.sql, whose helpers and conventions
-- this file uses (elemental_bot_* take the guild id first; errors are
-- 'el:<code>'; elemental__* helpers are granted to no one).
--
-- What is here:
--   * elemental_boards.team_id: a board that belongs to one team (NULL for the
--     shared element boards seed.ts made). One board per team.
--   * elemental_bot_board_ensure: makes the team's board with the evidence
--     frame the bot built (lib/elemental/board/frame.ts), or keeps it in step
--     with the team (element, plot label), and links the frame as the team's
--     canvas, so /tester notes land with no /canvas link.
--   * elemental_bot_board_close_dead: takes everyone off archived teams' boards.
--   * elemental_bot_board_access: sets who is on the board, the same people
--     the team channel lets in: the team's students edit (view only while the
--     team has fewer than 2), Host and Safety edit (to remove notes), Helper
--     and Mentor view. The bot reads Discord roles and passes Discord ids;
--     this maps them to PassionSeed accounts (auth.identities, provider
--     'discord') and removes everyone else. Never Judges, never owners: the
--     bot never passes them.
--
-- Boards are made with link access 'none', so a share link never lets anyone
-- in. Site admins can still open any board (callerRole in
-- lib/supabase/whiteboards.ts). Canvas changes go through
-- whiteboard_merge_elements, saved as the board owner. No whiteboard_* object
-- is created, altered or granted here.
--
-- Prod-first apply (AGENTS.md): additive and idempotent, safe to run twice.

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------

ALTER TABLE public.elemental_boards
  ADD COLUMN IF NOT EXISTS team_id uuid NULL REFERENCES public.elemental_teams (id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS elemental_boards_team_key
  ON public.elemental_boards (team_id) WHERE team_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

/** "water-03": the team's plot label, as the bot names its channel. */
CREATE OR REPLACE FUNCTION public.elemental__plot_label(p_element text, p_slot integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_element || '-' || lpad(p_slot::text, 2, '0');
$$;

/** The frame id lib/elemental/board/frame.ts gives a team (teamFrameId). */
CREATE OR REPLACE FUNCTION public.elemental__team_frame_id(p_team_id uuid)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT 'elemental-' || p_team_id::text;
$$;

/**
 * Saves changed elements on a board as its owner, the way the canvas writer
 * does: every element stamped updatedBy = owner, so the merge treats the
 * write as the board's moderator. Returns the merge's reply.
 */
CREATE OR REPLACE FUNCTION public.elemental__save_as_owner(p_board_id uuid, p_elements jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner uuid;
  v_stamped jsonb;
BEGIN
  SELECT owner_id INTO v_owner FROM public.whiteboards WHERE id = p_board_id;
  SELECT coalesce(jsonb_agg(
           el || jsonb_build_object('customData',
             CASE WHEN jsonb_typeof(el -> 'customData') = 'object' THEN el -> 'customData' ELSE '{}'::jsonb END
             || jsonb_build_object('updatedBy', v_owner::text))
           ORDER BY ord), '[]'::jsonb)
  INTO v_stamped
  FROM jsonb_array_elements(p_elements) WITH ORDINALITY AS t(el, ord);
  RETURN public.whiteboard_merge_elements(p_board_id, v_stamped);
END;
$$;

/** One saved element changed: fields merged in, version up one, a fresh nonce, updated now. */
CREATE OR REPLACE FUNCTION public.elemental__bump(p_el jsonb, p_patch jsonb)
RETURNS jsonb
LANGUAGE sql
VOLATILE
AS $$
  SELECT p_el || p_patch || jsonb_build_object(
    'version', coalesce((p_el ->> 'version')::bigint, 0) + 1,
    'versionNonce', 1 + floor(random() * 2147483646)::bigint,
    'updated', floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint);
$$;

-- ---------------------------------------------------------------------------
-- Bot functions
-- ---------------------------------------------------------------------------

/**
 * Makes or keeps the live team p_team_id's private board, and links its
 * frame as the team's canvas.
 *
 * p_elements: the evidence frame from buildTeamFrame (lib/elemental/board/frame.ts),
 * built for this team and the board owner; used only when the board is made.
 * Call with NULL first: when the board does not exist yet the reply is
 * {needs_frame: true, owner_id, label, frame_id} and nothing is written.
 * It must hold the frame elemental__team_frame_id(team) tagged
 * customData.project. The owner is the owner of the edition's first shared
 * element board (the staff account seed.ts used).
 *
 * When the board exists: its element and title follow the team (an element
 * change re-slots the team, and elemental_bot_team_set_element drops the
 * canvas link), the frame's name and header follow the plot label, and a
 * missing link is made again ('staff' link: no member checks).
 *
 * Returns {board_id, frame_id, created, renamed, linked, label, needs_frame: false}. Errors:
 * unknown_guild, team_not_found, team_not_live, no_board_owner (seed has not
 * run), bad_frame (p_elements is not this team's frame), frame_gone (someone
 * deleted the frame: staff restore it from the board's version history).
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_board_ensure(p_guild_id text, p_team_id uuid, p_elements jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_team public.elemental_teams;
  v_label text;
  v_frame_id text := public.elemental__team_frame_id(p_team_id);
  v_row public.elemental_boards;
  v_owner uuid;
  v_board_id uuid;
  v_created boolean := false;
  v_renamed boolean := false;
  v_linked boolean := false;
  v_elements jsonb;
  v_frame jsonb;
  v_header jsonb;
  v_old_label text;
  v_patch jsonb := '[]'::jsonb;
  v_link public.elemental_canvas_links;
BEGIN
  PERFORM public.elemental__lock(v_settings.edition);
  SELECT * INTO v_team FROM public.elemental_teams WHERE id = p_team_id AND edition = v_settings.edition;
  IF NOT FOUND THEN
    PERFORM public.elemental__fail('team_not_found');
  END IF;
  IF NOT public.elemental__is_live(v_team.status) OR v_team.slot IS NULL THEN
    PERFORM public.elemental__fail('team_not_live');
  END IF;
  v_label := public.elemental__plot_label(v_team.element, v_team.slot);

  SELECT * INTO v_row FROM public.elemental_boards WHERE edition = v_settings.edition AND team_id = v_team.id;
  IF NOT FOUND THEN
    SELECT w.owner_id INTO v_owner
    FROM public.elemental_boards b JOIN public.whiteboards w ON w.id = b.board_id
    WHERE b.edition = v_settings.edition AND b.team_id IS NULL
    ORDER BY b.created_at, b.board_id
    LIMIT 1;
    IF v_owner IS NULL THEN
      PERFORM public.elemental__fail('no_board_owner');
    END IF;
    -- First call: the bot builds the frame for this owner and calls again.
    IF p_elements IS NULL THEN
      RETURN jsonb_build_object('needs_frame', true, 'owner_id', v_owner, 'label', v_label,
        'frame_id', v_frame_id, 'created', false, 'renamed', false, 'linked', false);
    END IF;
    v_frame := public.elemental__live_frame(p_elements, v_frame_id);
    IF jsonb_typeof(p_elements) <> 'array' OR v_frame IS NULL
       OR v_frame -> 'customData' ->> 'project' IS DISTINCT FROM v_frame_id
       OR v_frame -> 'customData' ->> 'owner' IS DISTINCT FROM v_owner::text
       OR v_frame -> 'customData' ->> 'elementalTeam' IS DISTINCT FROM v_team.id::text
       OR jsonb_array_length(p_elements) > 100
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_elements) el
                  WHERE el ->> 'id' <> v_frame_id AND el ->> 'frameId' IS DISTINCT FROM v_frame_id) THEN
      PERFORM public.elemental__fail('bad_frame');
    END IF;
    INSERT INTO public.whiteboards (owner_id, title, link_access, elements)
    VALUES (v_owner, 'Elemental ' || v_label, 'none', p_elements)
    RETURNING id INTO v_board_id;
    INSERT INTO public.elemental_boards (edition, board_id, element, team_id)
    VALUES (v_settings.edition, v_board_id, v_team.element, v_team.id);
    v_created := true;
    PERFORM public.elemental__audit(v_settings.edition, NULL, 'team_board_made', v_team.id::text,
      jsonb_build_object('board_id', v_board_id));
  ELSE
    v_board_id := v_row.board_id;
    IF v_row.element <> v_team.element THEN
      UPDATE public.elemental_boards SET element = v_team.element
      WHERE edition = v_row.edition AND board_id = v_row.board_id;
    END IF;
    UPDATE public.whiteboards SET title = 'Elemental ' || v_label, link_access = 'none'
    WHERE id = v_board_id AND (title IS DISTINCT FROM 'Elemental ' || v_label OR link_access <> 'none');

    SELECT elements INTO v_elements FROM public.whiteboards WHERE id = v_board_id;
    v_frame := public.elemental__live_frame(v_elements, v_frame_id);
    IF v_frame IS NULL THEN
      PERFORM public.elemental__fail('frame_gone');
    END IF;
    v_old_label := v_frame -> 'customData' ->> 'elementalLabel';
    IF v_old_label IS DISTINCT FROM v_label OR v_frame ->> 'name' IS DISTINCT FROM v_label THEN
      v_patch := v_patch || jsonb_build_array(public.elemental__bump(v_frame, jsonb_build_object(
        'name', v_label,
        'customData', (v_frame -> 'customData') || jsonb_build_object('elementalLabel', v_label))));
      SELECT el INTO v_header FROM jsonb_array_elements(v_elements) el
      WHERE el ->> 'frameId' = v_frame_id AND el -> 'customData' ->> 'elementalHeader' = 'true'
        AND NOT public.elemental__el_deleted(el)
      LIMIT 1;
      IF v_header IS NOT NULL AND v_old_label IS NOT NULL THEN
        v_patch := v_patch || jsonb_build_array(public.elemental__bump(v_header, jsonb_build_object(
          'text', replace(v_header ->> 'text', v_old_label, v_label),
          'originalText', replace(coalesce(v_header ->> 'originalText', v_header ->> 'text'), v_old_label, v_label))));
      END IF;
      PERFORM public.elemental__save_as_owner(v_board_id, v_patch);
      v_renamed := true;
    END IF;
  END IF;

  SELECT * INTO v_link FROM public.elemental_canvas_links WHERE team_id = v_team.id;
  IF NOT FOUND OR v_link.board_id <> v_board_id OR v_link.frame_id <> v_frame_id THEN
    PERFORM public.elemental__canvas_link(v_team, v_board_id, v_frame_id, 'staff', NULL);
    v_linked := true;
  END IF;

  RETURN jsonb_build_object('needs_frame', false, 'board_id', v_board_id, 'frame_id', v_frame_id, 'label', v_label,
    'slot', v_team.slot, 'edition', v_team.edition, 'created', v_created, 'renamed', v_renamed, 'linked', v_linked);
END;
$$;

/**
 * Sets who is on team p_team_id's board. p_editors and p_viewers are Discord
 * ids the bot has already sorted by role, exactly as it sorts the team
 * channel's overwrites (bot/src/elemental/boardAccess.ts):
 *   editors: the team's students in the server with Paid (when at least 2),
 *            and staff with Host or Safety;
 *   viewers: staff with Helper or Mentor, and the students of a team with
 *            fewer than 2 (never one student alone with staff).
 * Judges and problem owners without a staff role are never passed.
 *
 * Ids map to PassionSeed accounts through auth.identities (provider
 * 'discord'); an id with no account is counted in `unlinked` (that person
 * gets in once they sign in with Discord and the next sync runs). Everyone
 * else on the board is removed. The frame's canvas editors are set to the
 * board editors, so they can change notes inside it.
 *
 * Returns {editors, viewers, removed, unlinked}: counts only. Errors:
 * unknown_guild, board_not_found (the team has no board yet: ensure first).
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_board_access(
  p_guild_id text, p_team_id uuid, p_editors text[], p_viewers text[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_board_id uuid;
  v_owner uuid;
  v_frame_id text := public.elemental__team_frame_id(p_team_id);
  v_frame jsonb;
  v_edit uuid[];
  v_view uuid[];
  v_unlinked integer;
  v_removed integer;
  v_editors jsonb;
BEGIN
  SELECT b.board_id, w.owner_id INTO v_board_id, v_owner
  FROM public.elemental_boards b JOIN public.whiteboards w ON w.id = b.board_id
  WHERE b.edition = v_settings.edition AND b.team_id = p_team_id;
  IF NOT FOUND THEN
    PERFORM public.elemental__fail('board_not_found');
  END IF;

  WITH wanted AS (
    SELECT DISTINCT d AS discord_id, true AS edit FROM unnest(coalesce(p_editors, '{}')) d
    WHERE public.elemental__is_snowflake(d)
    UNION
    SELECT DISTINCT d, false FROM unnest(coalesce(p_viewers, '{}')) d
    WHERE public.elemental__is_snowflake(d) AND NOT d = ANY (coalesce(p_editors, '{}'))
  ),
  mapped AS (
    SELECT w.discord_id, w.edit, (SELECT i.user_id FROM auth.identities i
                                  WHERE i.provider = 'discord' AND i.provider_id = w.discord_id
                                  ORDER BY i.created_at LIMIT 1) AS user_id
    FROM wanted w
  )
  SELECT
    coalesce(array_agg(DISTINCT user_id) FILTER (WHERE edit AND user_id IS NOT NULL AND user_id <> v_owner), '{}'),
    coalesce(array_agg(DISTINCT user_id) FILTER (WHERE NOT edit AND user_id IS NOT NULL AND user_id <> v_owner), '{}'),
    count(*) FILTER (WHERE user_id IS NULL)
  INTO v_edit, v_view, v_unlinked
  FROM mapped;
  v_view := ARRAY(SELECT unnest(v_view) EXCEPT SELECT unnest(v_edit));

  DELETE FROM public.whiteboard_members
  WHERE whiteboard_id = v_board_id AND NOT (user_id = ANY (v_edit) OR user_id = ANY (v_view));
  GET DIAGNOSTICS v_removed = ROW_COUNT;
  INSERT INTO public.whiteboard_members (whiteboard_id, user_id, role)
  SELECT v_board_id, u, 'editor' FROM unnest(v_edit) u
  ON CONFLICT (whiteboard_id, user_id) DO UPDATE SET role = 'editor' WHERE whiteboard_members.role <> 'editor';
  INSERT INTO public.whiteboard_members (whiteboard_id, user_id, role)
  SELECT v_board_id, u, 'viewer' FROM unnest(v_view) u
  ON CONFLICT (whiteboard_id, user_id) DO UPDATE SET role = 'viewer' WHERE whiteboard_members.role <> 'viewer';

  -- The canvas team: the board editors, sorted, at most whiteboard_canvas_editors' 30.
  v_editors := coalesce((SELECT jsonb_agg(u ORDER BY u) FROM (SELECT u::text FROM unnest(v_edit) u ORDER BY 1 LIMIT 30) s(u)), '[]'::jsonb);
  v_frame := public.elemental__live_frame((SELECT elements FROM public.whiteboards WHERE id = v_board_id), v_frame_id);
  IF v_frame IS NOT NULL AND (v_frame -> 'customData' -> 'editors') IS DISTINCT FROM v_editors THEN
    PERFORM public.elemental__save_as_owner(v_board_id, jsonb_build_array(public.elemental__bump(v_frame,
      jsonb_build_object('customData', (v_frame -> 'customData') || jsonb_build_object('editors', v_editors)))));
  END IF;

  RETURN jsonb_build_object('editors', cardinality(v_edit), 'viewers', cardinality(v_view),
    'removed', v_removed, 'unlinked', v_unlinked);
END;
$$;

/**
 * Takes everyone but the owner off the boards of teams that are no longer
 * live (archived), so a board never outlives its team's access. The bot runs
 * it once per guild every audit (5 minutes). Returns how many members were
 * removed. Site admins can still open the boards read-only.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_board_close_dead(p_guild_id text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_removed integer;
BEGIN
  DELETE FROM public.whiteboard_members m
  USING public.elemental_boards b
  JOIN public.elemental_teams t ON t.id = b.team_id
  WHERE b.edition = v_settings.edition AND m.whiteboard_id = b.board_id
    AND NOT public.elemental__is_live(t.status);
  GET DIAGNOSTICS v_removed = ROW_COUNT;
  RETURN v_removed;
END;
$$;

/** Discord ids of the edition's staff members (is_staff), for the bot to read their roles. */
CREATE OR REPLACE FUNCTION public.elemental_bot_staff_ids(p_guild_id text)
RETURNS SETOF text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT m.discord_user_id FROM public.elemental_members m
  WHERE m.edition = (public.elemental__settings(p_guild_id)).edition
    AND m.is_staff AND m.discord_user_id IS NOT NULL
  ORDER BY 1;
$$;

-- ---------------------------------------------------------------------------
-- Grants: the earlier files' loop, repeated (functions: nothing for PUBLIC,
-- anon or authenticated; helpers for no one; elemental_* for service_role;
-- elemental_bot_* also for elemental_bot).
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'elemental\_%'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, elemental_bot', fn.sig);
    IF fn.proname LIKE 'elemental\_\_%' THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM service_role', fn.sig);
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn.sig);
    END IF;
    IF fn.proname LIKE 'elemental\_bot\_%' AND fn.proname NOT LIKE 'elemental\_bot\_\_%' THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO elemental_bot', fn.sig);
    END IF;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.elemental__elements() TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental__is_snowflake(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental__valid_schedule(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental__valid_card_override(jsonb) TO service_role;
