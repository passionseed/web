-- Voice-room time log, hardening (HAC-117 follow-up to
-- 20261207220000_elemental_voice_sessions.sql, from the Astra review).
-- Additive and idempotent: one new helper, four functions replaced in place
-- (CREATE OR REPLACE keeps their grants). No table changes.
--
-- (1) Retention: a purged edition takes no new voice rows (a resync after the
--     purge used to write fresh Discord ids), and the purge trigger deletes
--     every time purged_at is set. Every write path takes the edition lock
--     before any stay's row lock, the same order as a purge, so a purge and a
--     resync queue instead of deadlocking (Grok review).
-- (2) Outages: a stay not seen for over 10 minutes (two resyncs) is closed at
--     its last sighting, and a fresh one opens if they are still there, so a
--     stretch the bot could not see is never credited.
-- (3) Shutdown: close_all closes such a stay at its last sighting too.

/** true unless the edition is purged. FOR SHARE: a purge waits for this transaction, or this sees the purge. */
CREATE OR REPLACE FUNCTION public.elemental__voice_edition_open(p_edition text)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_purged timestamptz;
BEGIN
  SELECT purged_at INTO v_purged FROM public.elemental_editions WHERE key = p_edition FOR SHARE;
  RETURN v_purged IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.elemental__voice_apply(
  p_settings public.elemental_settings, p_user_id text, p_channel_id text, p_at timestamptz, p_state jsonb, p_opened_by text)
RETURNS text
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_open public.elemental_voice_sessions;
  v_span public.elemental_voice_spans;
  v_member public.elemental_members;
  v_registration uuid;
  v_room uuid;
  v_target text;
  v_id uuid;
  v_moved boolean := false;
BEGIN
  IF NOT public.elemental__is_snowflake(p_user_id) OR (p_channel_id IS NOT NULL AND NOT public.elemental__is_snowflake(p_channel_id)) THEN
    PERFORM public.elemental__fail('bad_id');
  END IF;

  -- (1) A purged edition takes no new rows; the lock makes a purge wait for this write, or this write see the purge.
  IF NOT public.elemental__voice_edition_open(p_settings.edition) THEN
    RETURN 'purged';
  END IF;

  IF p_channel_id IS NOT NULL THEN
    SELECT id INTO v_room FROM public.elemental_teams
    WHERE edition = p_settings.edition AND discord_voice_channel_id = p_channel_id
    LIMIT 1;
  END IF;
  -- The room we log them in: a team's voice room, else none.
  v_target := CASE WHEN v_room IS NOT NULL THEN p_channel_id END;

  SELECT * INTO v_open FROM public.elemental_voice_sessions
  WHERE guild_id = p_settings.guild_id AND discord_user_id = p_user_id AND left_at IS NULL
  FOR UPDATE;

  -- Older than what we already saw for this stay: a late event never rewrites it.
  IF v_open.id IS NOT NULL AND p_at < v_open.last_seen_at THEN
    RETURN 'stale';
  END IF;

  -- (2) Not seen for longer than two resyncs: the bot was blind (down, disconnected,
  -- or the database refused). What happened in between is unknown, so the stay
  -- ends at its last sighting and, if they are still here, a fresh one starts now.
  IF v_open.id IS NOT NULL AND p_at - v_open.last_seen_at > interval '10 minutes' THEN
    PERFORM public.elemental__voice_close(v_open.id, v_open.last_seen_at, 'resync');
    v_open := NULL;
  END IF;

  IF v_open.id IS NOT NULL AND (v_target IS NULL OR v_open.channel_id <> v_target) THEN
    PERFORM public.elemental__voice_close(v_open.id, p_at, CASE WHEN p_channel_id IS NULL THEN 'left' ELSE 'moved' END);
    IF v_target IS NULL THEN
      RETURN 'closed';
    END IF;
    v_open := NULL;
    v_moved := true;
  END IF;
  IF v_target IS NULL THEN
    RETURN 'none';
  END IF;

  IF v_open.id IS NULL OR v_open.member_id IS NULL THEN
    SELECT * INTO v_member FROM public.elemental_members
    WHERE edition = p_settings.edition AND discord_user_id = p_user_id
    LIMIT 1;
    IF v_member.registration_member_id IS NOT NULL THEN
      SELECT registration_id INTO v_registration FROM public.hackathon_event_registration_members
      WHERE id = v_member.registration_member_id;
    END IF;
  END IF;

  IF v_open.id IS NULL THEN
    INSERT INTO public.elemental_voice_sessions (
      edition, guild_id, discord_user_id, member_id, member_team_id, registration_id, is_staff,
      channel_id, room_team_id, joined_at, last_seen_at, opened_by)
    VALUES (
      p_settings.edition, p_settings.guild_id, p_user_id, v_member.id, v_member.team_id, v_registration,
      coalesce(v_member.is_staff, false), v_target, v_room, p_at, p_at, p_opened_by)
    RETURNING id INTO v_id;
    INSERT INTO public.elemental_voice_spans (session_id, started_at, self_mute, self_deaf, server_mute, server_deaf, camera, streaming)
    VALUES (
      v_id, p_at,
      public.elemental__voice_flag(p_state, 'self_mute'), public.elemental__voice_flag(p_state, 'self_deaf'),
      public.elemental__voice_flag(p_state, 'server_mute'), public.elemental__voice_flag(p_state, 'server_deaf'),
      public.elemental__voice_flag(p_state, 'camera'), public.elemental__voice_flag(p_state, 'streaming'));
    RETURN CASE WHEN v_moved THEN 'moved' ELSE 'opened' END;
  END IF;

  UPDATE public.elemental_voice_sessions SET last_seen_at = greatest(last_seen_at, p_at) WHERE id = v_open.id;
  -- Linked their Discord while already in the room: who they are, from now on.
  IF v_open.member_id IS NULL AND v_member.id IS NOT NULL THEN
    UPDATE public.elemental_voice_sessions
    SET member_id = v_member.id, member_team_id = v_member.team_id, registration_id = v_registration, is_staff = coalesce(v_member.is_staff, false)
    WHERE id = v_open.id;
  END IF;
  SELECT * INTO v_span FROM public.elemental_voice_spans WHERE session_id = v_open.id AND ended_at IS NULL FOR UPDATE;
  IF v_span.id IS NOT NULL
     AND v_span.self_mute = public.elemental__voice_flag(p_state, 'self_mute')
     AND v_span.self_deaf = public.elemental__voice_flag(p_state, 'self_deaf')
     AND v_span.server_mute = public.elemental__voice_flag(p_state, 'server_mute')
     AND v_span.server_deaf = public.elemental__voice_flag(p_state, 'server_deaf')
     AND v_span.camera = public.elemental__voice_flag(p_state, 'camera')
     AND v_span.streaming = public.elemental__voice_flag(p_state, 'streaming') THEN
    RETURN 'same';
  END IF;
  IF v_span.id IS NOT NULL THEN
    UPDATE public.elemental_voice_spans SET ended_at = greatest(p_at, started_at) WHERE id = v_span.id;
  END IF;
  INSERT INTO public.elemental_voice_spans (session_id, started_at, self_mute, self_deaf, server_mute, server_deaf, camera, streaming)
  VALUES (
    v_open.id, CASE WHEN v_span.id IS NULL THEN p_at ELSE greatest(p_at, v_span.started_at) END,
    public.elemental__voice_flag(p_state, 'self_mute'), public.elemental__voice_flag(p_state, 'self_deaf'),
    public.elemental__voice_flag(p_state, 'server_mute'), public.elemental__voice_flag(p_state, 'server_deaf'),
    public.elemental__voice_flag(p_state, 'camera'), public.elemental__voice_flag(p_state, 'streaming'));
  RETURN 'state';
END;
$$;

CREATE OR REPLACE FUNCTION public.elemental_bot_voice_resync(p_guild_id text, p_present jsonb, p_at timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_row record;
  v_result text;
  v_closed integer := 0;
  v_opened integer := 0;
  v_refreshed integer := 0;
BEGIN
  IF jsonb_typeof(coalesce(p_present, '[]'::jsonb)) <> 'array' THEN
    PERFORM public.elemental__fail('bad_present');
  END IF;

  -- The edition lock before any stay's row lock, the same order as a purge
  -- (edition row, then its stays), so the two queue instead of deadlocking.
  IF NOT public.elemental__voice_edition_open(v_settings.edition) THEN
    RETURN jsonb_build_object('closed', 0, 'opened', 0, 'refreshed', 0);
  END IF;

  FOR v_row IN
    SELECT s.id, s.last_seen_at
    FROM public.elemental_voice_sessions s
    WHERE s.guild_id = v_settings.guild_id AND s.left_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(coalesce(p_present, '[]'::jsonb)) e
        WHERE e ->> 'user_id' = s.discord_user_id AND e ->> 'channel_id' = s.channel_id)
    FOR UPDATE OF s
  LOOP
    PERFORM public.elemental__voice_close(v_row.id, v_row.last_seen_at, 'resync');
    v_closed := v_closed + 1;
  END LOOP;

  FOR v_row IN SELECT e FROM jsonb_array_elements(coalesce(p_present, '[]'::jsonb)) e LOOP
    v_result := public.elemental__voice_apply(
      v_settings, v_row.e ->> 'user_id', v_row.e ->> 'channel_id', p_at, coalesce(v_row.e -> 'state', '{}'::jsonb), 'resync');
    IF v_result IN ('opened', 'moved') THEN
      v_opened := v_opened + 1;
    ELSIF v_result IN ('same', 'state') THEN
      v_refreshed := v_refreshed + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('closed', v_closed, 'opened', v_opened, 'refreshed', v_refreshed);
END;
$$;

CREATE OR REPLACE FUNCTION public.elemental_bot_voice_close_all(p_guild_id text, p_at timestamptz)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_row record;
  v_n integer := 0;
BEGIN
  -- Edition lock first, as in resync and a purge: no deadlock with a purge.
  IF NOT public.elemental__voice_edition_open(v_settings.edition) THEN
    RETURN 0;
  END IF;
  FOR v_row IN
    SELECT id, last_seen_at FROM public.elemental_voice_sessions WHERE guild_id = v_settings.guild_id AND left_at IS NULL FOR UPDATE
  LOOP
    -- (3) Not seen for longer than two resyncs (e.g. Discord was down before the stop): only up to the last sighting.
    PERFORM public.elemental__voice_close(
      v_row.id, CASE WHEN p_at - v_row.last_seen_at > interval '10 minutes' THEN v_row.last_seen_at ELSE p_at END, 'bot_stop');
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END;
$$;

CREATE OR REPLACE FUNCTION public.elemental__voice_purge_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Every time purged_at is set, not only the first: deleting nothing twice is harmless.
  IF NEW.purged_at IS NOT NULL THEN
    DELETE FROM public.elemental_voice_sessions WHERE edition = NEW.key;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('elemental__voice_edition_open', 'elemental__voice_apply', 'elemental__voice_purge_trigger', 'elemental_bot_voice_resync', 'elemental_bot_voice_close_all')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, elemental_bot', fn.sig);
    IF fn.proname LIKE 'elemental\_\_%' THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM service_role', fn.sig);
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn.sig);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO elemental_bot', fn.sig);
    END IF;
  END LOOP;
END;
$$;
