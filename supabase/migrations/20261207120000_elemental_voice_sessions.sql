-- HAC-117: Elemental voice-room time log (Big, 2026-12-07).
--
-- When a student sits in a Discord voice room, the bot records who, which
-- room, when they came and went, and how their mic, headphones, camera and
-- screen share were set while there. Internal research only: how working
-- together relates to final scores. The bot never joins a voice channel and
-- never receives audio; this is Discord's voice *state* only (who is where,
-- muted or not), the same thing every member sees in the channel list.
--
--   elemental_voice_sessions: one row per stay in one voice channel.
--   elemental_voice_spans:    the stay cut where the mute/deafen/camera/
--                             screen state changed, so "unmuted minutes"
--                             is a plain sum.
--
-- Written only through elemental_bot_voice_* (SECURITY DEFINER, the bot's
-- least-privilege login). Read by staff pages with the service role, and by
-- admins under RLS. Additive and idempotent: safe to run twice.

CREATE TABLE IF NOT EXISTS public.elemental_voice_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition text NOT NULL REFERENCES public.elemental_editions (key),
  guild_id text NOT NULL CHECK (public.elemental__is_snowflake(guild_id)),
  discord_user_id text NOT NULL CHECK (public.elemental__is_snowflake(discord_user_id)),
  -- Who, as the island knew them when they joined (NULL: not an island member, e.g. most staff).
  member_id uuid NULL REFERENCES public.elemental_members (id) ON DELETE SET NULL,
  member_team_id uuid NULL REFERENCES public.elemental_teams (id) ON DELETE SET NULL,
  registration_id uuid NULL REFERENCES public.hackathon_event_registrations (id) ON DELETE SET NULL,
  is_staff boolean NOT NULL DEFAULT false,
  -- Where: the channel, and the team whose voice room it is (NULL: a shared room).
  channel_id text NOT NULL CHECK (public.elemental__is_snowflake(channel_id)),
  room_team_id uuid NULL REFERENCES public.elemental_teams (id) ON DELETE SET NULL,
  joined_at timestamptz NOT NULL,
  left_at timestamptz NULL,
  -- The last time the bot saw them there (every event and every resync). After
  -- a crash, an unclosed stay is closed here, so it never grows past what was seen.
  last_seen_at timestamptz NOT NULL,
  -- join: a live event. resync: already in the room when the bot (re)started.
  opened_by text NOT NULL CHECK (opened_by IN ('join', 'resync')),
  close_reason text NULL CHECK (close_reason IS NULL OR close_reason IN ('left', 'moved', 'bot_stop', 'resync')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT elemental_voice_sessions_order CHECK (left_at IS NULL OR left_at >= joined_at),
  CONSTRAINT elemental_voice_sessions_closed CHECK ((left_at IS NULL) = (close_reason IS NULL))
);

-- At most one open stay per person per server: the bot's writes can't double-count.
CREATE UNIQUE INDEX IF NOT EXISTS elemental_voice_sessions_open_key
  ON public.elemental_voice_sessions (guild_id, discord_user_id) WHERE left_at IS NULL;
CREATE INDEX IF NOT EXISTS elemental_voice_sessions_room_idx
  ON public.elemental_voice_sessions (edition, room_team_id, joined_at);
CREATE INDEX IF NOT EXISTS elemental_voice_sessions_member_team_idx
  ON public.elemental_voice_sessions (edition, member_team_id, joined_at);

CREATE TABLE IF NOT EXISTS public.elemental_voice_spans (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES public.elemental_voice_sessions (id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL,
  ended_at timestamptz NULL,
  self_mute boolean NOT NULL,
  self_deaf boolean NOT NULL,
  -- Muted or deafened by a moderator.
  server_mute boolean NOT NULL DEFAULT false,
  server_deaf boolean NOT NULL DEFAULT false,
  camera boolean NOT NULL,
  streaming boolean NOT NULL,
  CONSTRAINT elemental_voice_spans_order CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS elemental_voice_spans_open_key
  ON public.elemental_voice_spans (session_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS elemental_voice_spans_session_idx
  ON public.elemental_voice_spans (session_id, started_at);

-- RLS as every Elemental table: no grants to anon/authenticated/the bot login,
-- the service role for staff pages, and an admins-read policy kept inert.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['elemental_voice_sessions', 'elemental_voice_spans'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated, elemental_bot', t);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS "admins read %s" ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY "admins read %s" ON public.%I FOR SELECT TO authenticated '
      'USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = ''admin''))', t, t);
  END LOOP;
END;
$$;

/** The voice state the bot sends, as a typed row. Missing keys read as false. */
CREATE OR REPLACE FUNCTION public.elemental__voice_flag(p_state jsonb, p_key text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT coalesce((p_state ->> p_key)::boolean, false);
$$;

/** Ends a stay: its open span, then the stay itself. Never earlier than it began. */
CREATE OR REPLACE FUNCTION public.elemental__voice_close(p_session_id uuid, p_at timestamptz, p_reason text)
RETURNS void
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.elemental_voice_spans
  SET ended_at = greatest(p_at, started_at)
  WHERE session_id = p_session_id AND ended_at IS NULL;
  UPDATE public.elemental_voice_sessions
  SET left_at = greatest(p_at, joined_at), close_reason = p_reason, last_seen_at = greatest(last_seen_at, p_at, joined_at)
  WHERE id = p_session_id AND left_at IS NULL;
END;
$$;

/**
 * One person's voice state in one server at p_at: channel NULL means not in
 * voice. Only team voice rooms are logged (Neon review, HAC-117): a shared
 * room, a staff lounge or a safety room counts as not in a team room, so
 * nothing about it is stored. Closes, moves, opens or splits a span as
 * needed. Returns 'opened', 'moved', 'closed', 'state', 'same', 'stale' or 'none'.
 */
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

/** A live VoiceStateUpdate. p_channel_id NULL: they left voice. */
CREATE OR REPLACE FUNCTION public.elemental_bot_voice_event(
  p_guild_id text, p_user_id text, p_channel_id text, p_at timestamptz, p_state jsonb)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN public.elemental__voice_apply(public.elemental__settings(p_guild_id), p_user_id, p_channel_id, p_at, p_state, 'join');
END;
$$;

/**
 * Who is in voice right now, per the bot's gateway cache: on start and every
 * few minutes. p_present is [{"user_id","channel_id","state":{...}}]. An open
 * stay nobody is in any more is closed at its last_seen_at (the bot missed
 * the leave, e.g. it was down); everyone present is opened or refreshed.
 * Returns {"closed": n, "opened": n, "refreshed": n}.
 */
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

/** The bot is shutting down cleanly: close every open stay in this server now. */
CREATE OR REPLACE FUNCTION public.elemental_bot_voice_close_all(p_guild_id text, p_at timestamptz)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_id uuid;
  v_n integer := 0;
BEGIN
  FOR v_id IN
    SELECT id FROM public.elemental_voice_sessions WHERE guild_id = v_settings.guild_id AND left_at IS NULL FOR UPDATE
  LOOP
    PERFORM public.elemental__voice_close(v_id, p_at, 'bot_stop');
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END;
$$;

/**
 * Per-team totals for the staff page: students only, in their own team's
 * voice room. An open stay counts up to now while the bot saw it in the
 * last 10 minutes (it resyncs every 5), else only up to that last sighting.
 * room_minutes, unmuted_minutes, camera_minutes and screen_minutes are
 * student-minutes (two students for an hour = 120); together_minutes is
 * clock time. together_minutes:
 * time with at least two of the team's students in the room at once.
 */
CREATE OR REPLACE FUNCTION public.elemental_voice_team_totals(p_edition text)
RETURNS TABLE (
  team_id uuid,
  students_seen integer,
  room_minutes numeric,
  unmuted_minutes numeric,
  camera_minutes numeric,
  screen_minutes numeric,
  together_minutes numeric,
  last_seen_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH s AS (
    SELECT v.id, v.member_team_id AS team_id, v.discord_user_id, v.joined_at AS t0,
           -- An open stay counts to now while the bot still sees it; after a crash, only to its last sighting.
           coalesce(v.left_at, CASE WHEN now() - v.last_seen_at <= interval '10 minutes' THEN now() ELSE v.last_seen_at END) AS t1,
           v.last_seen_at
    FROM public.elemental_voice_sessions v
    WHERE v.edition = p_edition AND NOT v.is_staff AND v.member_team_id IS NOT NULL AND v.room_team_id = v.member_team_id
  ),
  sp AS (
    SELECT s.team_id,
           extract(epoch FROM greatest(least(coalesce(p.ended_at, s.t1), s.t1) - p.started_at, interval '0')) / 60 AS minutes,
           p.self_mute OR p.self_deaf OR p.server_mute OR p.server_deaf AS muted,
           p.camera, p.streaming
    FROM s JOIN public.elemental_voice_spans p ON p.session_id = s.id
  ),
  ev AS (
    SELECT team_id, t0 AS t, 1 AS d FROM s WHERE t1 > t0
    UNION ALL
    SELECT team_id, t1 AS t, -1 AS d FROM s WHERE t1 > t0
  ),
  run AS (
    SELECT team_id, t,
           sum(d) OVER (PARTITION BY team_id ORDER BY t, d ROWS UNBOUNDED PRECEDING) AS n,
           lead(t) OVER (PARTITION BY team_id ORDER BY t, d) AS next_t
    FROM ev
  ),
  together AS (
    SELECT team_id, coalesce(sum(extract(epoch FROM next_t - t)) FILTER (WHERE n >= 2), 0) / 60 AS minutes
    FROM run GROUP BY team_id
  ),
  stays AS (
    SELECT team_id, count(DISTINCT discord_user_id)::integer AS students, sum(extract(epoch FROM t1 - t0)) / 60 AS minutes, max(last_seen_at) AS last_seen
    FROM s WHERE t1 > t0 GROUP BY team_id
  ),
  states AS (
    SELECT team_id,
           sum(minutes) FILTER (WHERE NOT muted) AS unmuted,
           sum(minutes) FILTER (WHERE camera) AS camera,
           sum(minutes) FILTER (WHERE streaming) AS screen
    FROM sp GROUP BY team_id
  )
  SELECT st.team_id, st.students,
         round(st.minutes, 1), round(coalesce(x.unmuted, 0), 1), round(coalesce(x.camera, 0), 1), round(coalesce(x.screen, 0), 1),
         round(coalesce(tg.minutes, 0), 1), st.last_seen
  FROM stays st
  LEFT JOIN states x ON x.team_id = st.team_id
  LEFT JOIN together tg ON tg.team_id = st.team_id;
$$;

/**
 * elemental_purge_edition (core) stamps elemental_editions.purged_at. The
 * voice log goes with it: every stay and span of that edition is deleted, so
 * no Discord id or sign-up link outlives the edition's retention date.
 */
CREATE OR REPLACE FUNCTION public.elemental__voice_purge_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.purged_at IS NOT NULL AND OLD.purged_at IS NULL THEN
    DELETE FROM public.elemental_voice_sessions WHERE edition = NEW.key;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS elemental_editions_voice_purge ON public.elemental_editions;
CREATE TRIGGER elemental_editions_voice_purge
  AFTER UPDATE OF purged_at ON public.elemental_editions
  FOR EACH ROW EXECUTE FUNCTION public.elemental__voice_purge_trigger();

-- Grants, as every Elemental migration sets them: elemental_bot_* to the bot
-- (and service_role), helpers to nobody, the totals to service_role only;
-- never PUBLIC, anon or authenticated.
DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'elemental__voice_flag', 'elemental__voice_close', 'elemental__voice_apply', 'elemental__voice_purge_trigger',
        'elemental_bot_voice_event', 'elemental_bot_voice_resync', 'elemental_bot_voice_close_all',
        'elemental_voice_team_totals')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, elemental_bot', fn.sig);
    IF fn.proname LIKE 'elemental\_\_%' THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM service_role', fn.sig);
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn.sig);
    END IF;
    IF fn.proname LIKE 'elemental\_bot\_%' THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO elemental_bot', fn.sig);
    END IF;
  END LOOP;
END;
$$;
