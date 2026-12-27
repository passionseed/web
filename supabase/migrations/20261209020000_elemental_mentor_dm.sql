-- Elemental: Discord DMs to mentors (adults), behind ELEMENTAL_MENTOR_DM=on.
--
-- elemental_bot_mentor_dm_due(p_guild_id): the mentor DMs due now, each not
-- yet claimed in elemental_posts (kind 'mentor_dm_' || kind, key = booking id;
-- a DM that failed 5 times is given up):
--   ask    a pending talk still to come: the mentor can accept or decline it
--          with two buttons
--   brief  an accepted talk that starts within 5 minutes (or started less
--          than 3 minutes ago): team, rooms, topic, members, board link
-- Only to the booking's own mentor, and only when mentor_profiles.
-- discord_user_id holds a Discord id that is not a student's in this edition
-- (a claimed non-staff member), so a mistyped id can never DM a student.
-- Live teams only. Never a student's name, school, contact or registration
-- id: members come back as Discord ids (the bot shows them as mentions that
-- never ping).
--
-- elemental_bot_mentor_answer(p_guild_id, p_user, p_booking_id, p_answer):
-- the mentor's ✅ / ❌ in that DM. The clicker must be the booking's mentor
-- (discord_user_id), the booking still pending and still to come. Applies the
-- same transition the web does (lib/hackathon/mentor-booking-actions.ts
-- updateMentorBookingStatus):
--   yes  status confirmed, then every confirmed booking that overlaps it
--        (this one included) is numbered 1..n by created_at as discord_room
--        (mentor-db.ts assignDiscordRooms)
--   no   status cancelled, discord_room and cancellation_reason NULL, then
--        the confirmed bookings that overlapped it are numbered again
-- The team channel lines (accepted / can't make it) still come from
-- elemental_bot_mentor_updates. Audited (actor, booking, answer).
-- Returns {result, slot, room}; result is one of confirmed, cancelled,
-- not_found, not_yours, already_confirmed, already_cancelled, past.
--
-- Additive and idempotent: one column if missing, two functions.

ALTER TABLE public.mentor_profiles ADD COLUMN IF NOT EXISTS discord_user_id text;

CREATE OR REPLACE FUNCTION public.elemental_bot_mentor_dm_due(p_guild_id text)
RETURNS TABLE (kind text, booking_id uuid, mentor_discord_id text, slot timestamptz, duration_minutes integer,
  notes text, room integer, team_slot integer, element text, project_name text, voice_channel_id text,
  member_ids jsonb)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_now timestamptz := now();
BEGIN
  RETURN QUERY
  WITH due AS (
    SELECT 'ask'::text AS k, b.*
    FROM public.mentor_bookings b
    WHERE b.elemental_team_id IS NOT NULL AND b.status = 'pending' AND b.slot_datetime > v_now
    UNION ALL
    SELECT 'brief'::text, b.*
    FROM public.mentor_bookings b
    WHERE b.elemental_team_id IS NOT NULL AND b.status = 'confirmed'
      AND b.slot_datetime <= v_now + interval '5 minutes'
      AND b.slot_datetime > v_now - interval '3 minutes'
  )
  SELECT d.k, d.id, mp.discord_user_id, d.slot_datetime, d.duration_minutes, d.notes, d.discord_room,
    t.slot, t.element::text, t.project_name, t.discord_voice_channel_id,
    coalesce((
      SELECT jsonb_agg(m.discord_user_id ORDER BY m.created_at, m.discord_user_id)
      FROM public.elemental_members m
      WHERE m.team_id = t.id AND m.discord_user_id IS NOT NULL
    ), '[]'::jsonb)
  FROM due d
  JOIN public.elemental_teams t ON t.id = d.elemental_team_id
  JOIN public.mentor_profiles mp ON mp.id = d.mentor_id
  WHERE t.edition = v_settings.edition AND public.elemental__is_live(t.status)
    AND coalesce(public.elemental__is_snowflake(mp.discord_user_id), false)
    AND NOT EXISTS (
      SELECT 1 FROM public.elemental_members s
      WHERE s.edition = v_settings.edition AND s.discord_user_id = mp.discord_user_id AND NOT s.is_staff)
    AND NOT EXISTS (
      SELECT 1 FROM public.elemental_posts p
      WHERE p.edition = v_settings.edition AND p.kind = 'mentor_dm_' || d.k AND p.key = d.id::text
        AND (p.status <> 'failed' OR p.attempts >= 5))
  ORDER BY d.slot_datetime, d.k
  LIMIT 50;
END;
$$;

CREATE OR REPLACE FUNCTION public.elemental_bot_mentor_answer(
  p_guild_id text, p_user text, p_booking_id uuid, p_answer text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_user text := public.elemental__user(p_user);
  v_b public.mentor_bookings;
  v_mentor_discord text;
  v_end timestamptz;
  v_overlap uuid[];
BEGIN
  IF p_answer IS NULL OR p_answer NOT IN ('yes', 'no') THEN
    PERFORM public.elemental__fail('bad_answer');
  END IF;
  SELECT b.* INTO v_b
  FROM public.mentor_bookings b
  JOIN public.elemental_teams t ON t.id = b.elemental_team_id
  WHERE b.id = p_booking_id AND t.edition = v_settings.edition
  FOR UPDATE OF b;
  IF v_b.id IS NULL THEN
    RETURN jsonb_build_object('result', 'not_found');
  END IF;
  SELECT mp.discord_user_id INTO v_mentor_discord FROM public.mentor_profiles mp WHERE mp.id = v_b.mentor_id;
  IF v_mentor_discord IS NULL OR v_mentor_discord <> v_user THEN
    RETURN jsonb_build_object('result', 'not_yours');
  END IF;
  IF v_b.status <> 'pending' THEN
    RETURN jsonb_build_object('result', 'already_' || v_b.status::text, 'slot', v_b.slot_datetime, 'room', v_b.discord_room);
  END IF;
  IF v_b.slot_datetime <= now() THEN
    RETURN jsonb_build_object('result', 'past', 'slot', v_b.slot_datetime);
  END IF;

  v_end := v_b.slot_datetime + make_interval(mins => v_b.duration_minutes);
  IF p_answer = 'yes' THEN
    UPDATE public.mentor_bookings SET status = 'confirmed', discord_room = NULL WHERE id = v_b.id;
    WITH grp AS (
      SELECT x.id, row_number() OVER (ORDER BY x.created_at, x.id)::integer AS n
      FROM public.mentor_bookings x
      WHERE x.status = 'confirmed'
        AND (x.id = v_b.id OR (x.slot_datetime < v_end
             AND x.slot_datetime + make_interval(mins => x.duration_minutes) > v_b.slot_datetime))
    )
    UPDATE public.mentor_bookings m SET discord_room = grp.n FROM grp WHERE m.id = grp.id;
  ELSE
    SELECT array_agg(x.id) INTO v_overlap
    FROM public.mentor_bookings x
    WHERE x.status = 'confirmed' AND x.id <> v_b.id
      AND x.slot_datetime < v_end
      AND x.slot_datetime + make_interval(mins => x.duration_minutes) > v_b.slot_datetime;
    UPDATE public.mentor_bookings
    SET status = 'cancelled', discord_room = NULL, cancellation_reason = NULL
    WHERE id = v_b.id;
    IF v_overlap IS NOT NULL THEN
      WITH grp AS (
        SELECT x.id, row_number() OVER (ORDER BY x.created_at, x.id)::integer AS n
        FROM public.mentor_bookings x WHERE x.id = ANY (v_overlap)
      )
      UPDATE public.mentor_bookings m SET discord_room = grp.n FROM grp WHERE m.id = grp.id;
    END IF;
  END IF;

  PERFORM public.elemental__audit(v_settings.edition, v_user, 'mentor_answer', v_b.id::text,
    jsonb_build_object('answer', p_answer));
  SELECT b.* INTO v_b FROM public.mentor_bookings b WHERE b.id = p_booking_id;
  RETURN jsonb_build_object('result', v_b.status::text, 'slot', v_b.slot_datetime, 'room', v_b.discord_room);
END;
$$;

-- Grants, as every Elemental migration sets them: elemental_bot_* to the bot
-- (and service_role), never PUBLIC, anon or authenticated.
REVOKE ALL ON FUNCTION public.elemental_bot_mentor_dm_due(text) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_bot_mentor_dm_due(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_mentor_dm_due(text) TO elemental_bot;
REVOKE ALL ON FUNCTION public.elemental_bot_mentor_answer(text, text, uuid, text) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_bot_mentor_answer(text, text, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_mentor_answer(text, text, uuid, text) TO elemental_bot;
