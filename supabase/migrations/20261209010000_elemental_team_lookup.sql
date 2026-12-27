-- Elemental: "ทีมของคนนี้", the staff right-click lookup (Discord user context menu).
--
-- elemental_bot_team_lookup(p_guild_id, p_actor, p_user): which team a member
-- is on, plus a snapshot staff can act on. The bot gates it to Host, Safety,
-- Helper and Mentor (the people who can read every team board) before calling;
-- roles live in Discord, so SQL cannot check them, the same as /el whois.
-- Every lookup is audited (actor, target), with no detail.
--
-- Returns an allowlist of fields, never a name, school, contact or
-- registration id of a student:
--   claimed, is_staff,
--   team: slot, element, project_name, channel_id, voice_channel_id, member_ids
--         (live teams only, else NULL),
--   mentor: accepted (confirmed talks, all time), next (the next pending or
--           confirmed talk still to come: slot, mentor_name, status, room),
--   testers: counted tester entries,
--   board_edited_at: the last save on the team's own board (any editor),
--   handin_at, handin_late.
--
-- Additive and idempotent: one new function, no table changes.

CREATE OR REPLACE FUNCTION public.elemental_bot_team_lookup(p_guild_id text, p_actor text, p_user text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_actor text := public.elemental__user(p_actor);
  v_user text := public.elemental__user(p_user);
  v_member public.elemental_members := public.elemental__member(v_settings.edition, v_user);
  v_team public.elemental_teams;
  v_due timestamptz;
BEGIN
  PERFORM public.elemental__audit(v_settings.edition, v_actor, 'team_lookup', v_user, '{}'::jsonb);
  IF v_member.id IS NULL THEN
    RETURN jsonb_build_object('claimed', false);
  END IF;
  SELECT * INTO v_team FROM public.elemental_teams
  WHERE id = public.elemental__live_team_of(v_member);
  IF v_team.id IS NULL THEN
    RETURN jsonb_build_object('claimed', true, 'is_staff', v_member.is_staff, 'team', NULL);
  END IF;
  SELECT e.handin_due_at INTO v_due FROM public.elemental_editions e WHERE e.key = v_team.edition;
  RETURN jsonb_build_object(
    'claimed', true,
    'is_staff', v_member.is_staff,
    'team', jsonb_build_object(
      'slot', v_team.slot,
      'element', v_team.element,
      'project_name', v_team.project_name,
      'channel_id', v_team.discord_channel_id,
      'voice_channel_id', v_team.discord_voice_channel_id,
      'member_ids', coalesce((
        SELECT jsonb_agg(m.discord_user_id ORDER BY m.created_at, m.discord_user_id)
        FROM public.elemental_members m
        WHERE m.team_id = v_team.id AND m.discord_user_id IS NOT NULL
      ), '[]'::jsonb)),
    'mentor', jsonb_build_object(
      'accepted', (SELECT count(*) FROM public.mentor_bookings b
                   WHERE b.elemental_team_id = v_team.id AND b.status = 'confirmed')::integer,
      'next', (
        SELECT jsonb_build_object(
          'slot', b.slot_datetime,
          'mentor_name', (SELECT mp.full_name FROM public.mentor_profiles mp WHERE mp.id = b.mentor_id),
          'status', b.status::text,
          'room', b.discord_room)
        FROM public.mentor_bookings b
        WHERE b.elemental_team_id = v_team.id
          AND b.status IN ('pending', 'confirmed')
          AND b.slot_datetime + make_interval(mins => b.duration_minutes) > now()
        ORDER BY b.slot_datetime
        LIMIT 1)),
    'testers', (SELECT count(*) FROM public.elemental_tester_entries t
                WHERE t.team_id = v_team.id AND t.counted AND t.removed_at IS NULL)::integer,
    'board_edited_at', (
      SELECT max(c.created_at)
      FROM public.elemental_boards bd
      JOIN public.whiteboard_changes c ON c.whiteboard_id = bd.board_id
      WHERE bd.team_id = v_team.id),
    'handin_at', v_team.handin_at,
    'handin_late', v_team.handin_at IS NOT NULL AND v_due IS NOT NULL AND v_team.handin_at > v_due);
END;
$$;

-- Grants, as every Elemental migration sets them: elemental_bot_* to the bot
-- (and service_role), never PUBLIC, anon or authenticated.
REVOKE ALL ON FUNCTION public.elemental_bot_team_lookup(text, text, text) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_bot_team_lookup(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_team_lookup(text, text, text) TO elemental_bot;
