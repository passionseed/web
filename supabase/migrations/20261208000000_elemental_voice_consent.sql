-- Voice-room log consent (HAC-117, Big 2026-12-07): the bot logs a person's
-- voice-room time only while their current choice is "ok". No answer and
-- "not ok" both mean nothing is written; changing to "not ok" deletes their
-- voice rows for the edition. Enforced here, not in the bot.
--
-- Additive and idempotent: two new tables (RLS on, admins read), one helper,
-- four bot functions, a staff totals function, and three voice functions from
-- 20261207230000_elemental_voice_log_hardening.sql replaced in place.
--
-- Lock order everywhere: the edition row, then the person's choice row, then
-- their stays (the purge takes the edition, then stays and choices).

CREATE TABLE IF NOT EXISTS public.elemental_voice_consents (
  edition text NOT NULL REFERENCES public.elemental_editions (key) ON DELETE CASCADE,
  discord_user_id text NOT NULL CHECK (public.elemental__is_snowflake(discord_user_id)),
  choice text NOT NULL CHECK (choice IN ('ok', 'not_ok')),
  notice_version text NOT NULL CHECK (notice_version ~ '^[a-z0-9][a-z0-9._-]{0,39}$'),
  decided_at timestamptz NOT NULL DEFAULT now(),
  -- Every choice in order: [{"choice", "notice_version", "at"}], oldest first.
  history jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(history) = 'array'),
  PRIMARY KEY (edition, discord_user_id)
);

DO $$
BEGIN
  ALTER TABLE public.elemental_voice_consents ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON TABLE public.elemental_voice_consents FROM PUBLIC, anon, authenticated, elemental_bot;
  GRANT ALL ON TABLE public.elemental_voice_consents TO service_role;
  DROP POLICY IF EXISTS "admins read elemental_voice_consents" ON public.elemental_voice_consents;
  CREATE POLICY "admins read elemental_voice_consents" ON public.elemental_voice_consents FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
END;
$$;

/** true only when this person's current choice for the edition is "ok". Locks that choice (FOR SHARE). */
CREATE OR REPLACE FUNCTION public.elemental__voice_consented(p_edition text, p_user_id text)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_choice text;
BEGIN
  SELECT choice INTO v_choice FROM public.elemental_voice_consents
  WHERE edition = p_edition AND discord_user_id = p_user_id
  FOR SHARE;
  RETURN coalesce(v_choice = 'ok', false);
END;
$$;

/**
 * A button press on the voice-log notice: "ok" or "not_ok", with the notice
 * version they saw. Keeps one current choice per person per edition and
 * appends to its history. "not_ok" deletes every stay (and span) of theirs in
 * this edition. Anyone in the server may answer, staff and mentors too.
 * Returns {"choice", "changed", "deleted"}.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_voice_consent_set(
  p_guild_id text, p_user_id text, p_choice text, p_notice_version text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_before text;
  v_deleted integer := 0;
BEGIN
  IF NOT public.elemental__is_snowflake(p_user_id) THEN
    PERFORM public.elemental__fail('bad_id');
  END IF;
  IF p_choice IS NULL OR p_choice NOT IN ('ok', 'not_ok') THEN
    PERFORM public.elemental__fail('bad_choice');
  END IF;
  IF p_notice_version IS NULL OR p_notice_version !~ '^[a-z0-9][a-z0-9._-]{0,39}$' THEN
    PERFORM public.elemental__fail('bad_version');
  END IF;
  -- The edition lock first, as every voice write and the purge.
  IF NOT public.elemental__voice_edition_open(v_settings.edition) THEN
    PERFORM public.elemental__fail('purged');
  END IF;

  SELECT choice INTO v_before FROM public.elemental_voice_consents
  WHERE edition = v_settings.edition AND discord_user_id = p_user_id
  FOR UPDATE;

  INSERT INTO public.elemental_voice_consents AS c (edition, discord_user_id, choice, notice_version, decided_at, history)
  VALUES (
    v_settings.edition, p_user_id, p_choice, p_notice_version, now(),
    jsonb_build_array(jsonb_build_object('choice', p_choice, 'notice_version', p_notice_version, 'at', now())))
  ON CONFLICT (edition, discord_user_id) DO UPDATE
  SET choice = EXCLUDED.choice, notice_version = EXCLUDED.notice_version, decided_at = EXCLUDED.decided_at,
      history = c.history || jsonb_build_object('choice', EXCLUDED.choice, 'notice_version', EXCLUDED.notice_version, 'at', EXCLUDED.decided_at);

  IF p_choice = 'not_ok' THEN
    DELETE FROM public.elemental_voice_sessions WHERE edition = v_settings.edition AND discord_user_id = p_user_id;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object('choice', p_choice, 'changed', v_before IS DISTINCT FROM p_choice, 'deleted', v_deleted);
END;
$$;

-- The one Discord post of the notice per edition (ELEMENTAL_VOICE_NOTICE_POST
-- on the bot): claimed before sending, recorded after, so a restart or a
-- redeploy never posts it twice. No personal data.
CREATE TABLE IF NOT EXISTS public.elemental_voice_notice_posts (
  edition text PRIMARY KEY REFERENCES public.elemental_editions (key) ON DELETE CASCADE,
  guild_id text NOT NULL CHECK (public.elemental__is_snowflake(guild_id)),
  notice_version text NOT NULL CHECK (notice_version ~ '^[a-z0-9][a-z0-9._-]{0,39}$'),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  channel_id text NULL CHECK (channel_id IS NULL OR public.elemental__is_snowflake(channel_id)),
  message_id text NULL CHECK (message_id IS NULL OR public.elemental__is_snowflake(message_id)),
  posted_at timestamptz NULL,
  CONSTRAINT elemental_voice_notice_posts_done CHECK ((posted_at IS NULL) = (message_id IS NULL))
);

DO $$
BEGIN
  ALTER TABLE public.elemental_voice_notice_posts ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON TABLE public.elemental_voice_notice_posts FROM PUBLIC, anon, authenticated, elemental_bot;
  GRANT ALL ON TABLE public.elemental_voice_notice_posts TO service_role;
  DROP POLICY IF EXISTS "admins read elemental_voice_notice_posts" ON public.elemental_voice_notice_posts;
  CREATE POLICY "admins read elemental_voice_notice_posts" ON public.elemental_voice_notice_posts FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
END;
$$;

/**
 * Before the bot posts the notice: 'go' (this caller posts now), 'posted'
 * (already posted for this edition, never again) or 'busy' (another start
 * claimed it in the last 10 minutes). A claim that never became a post (the
 * bot died mid-send) can be taken again after 10 minutes.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_voice_notice_claim(p_guild_id text, p_notice_version text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_row public.elemental_voice_notice_posts;
BEGIN
  IF p_notice_version IS NULL OR p_notice_version !~ '^[a-z0-9][a-z0-9._-]{0,39}$' THEN
    PERFORM public.elemental__fail('bad_version');
  END IF;
  INSERT INTO public.elemental_voice_notice_posts AS p (edition, guild_id, notice_version)
  VALUES (v_settings.edition, v_settings.guild_id, p_notice_version)
  ON CONFLICT (edition) DO UPDATE SET claimed_at = now(), guild_id = EXCLUDED.guild_id, notice_version = EXCLUDED.notice_version
  WHERE p.posted_at IS NULL AND p.claimed_at < now() - interval '10 minutes'
  RETURNING * INTO v_row;
  IF v_row.edition IS NOT NULL THEN
    RETURN 'go';
  END IF;
  SELECT * INTO v_row FROM public.elemental_voice_notice_posts WHERE edition = v_settings.edition;
  RETURN CASE WHEN v_row.posted_at IS NOT NULL THEN 'posted' ELSE 'busy' END;
END;
$$;

/** The post went out: where, and its message id. true when recorded. */
CREATE OR REPLACE FUNCTION public.elemental_bot_voice_notice_posted(p_guild_id text, p_channel_id text, p_message_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  IF NOT public.elemental__is_snowflake(p_channel_id) OR NOT public.elemental__is_snowflake(p_message_id) THEN
    PERFORM public.elemental__fail('bad_id');
  END IF;
  UPDATE public.elemental_voice_notice_posts
  SET channel_id = p_channel_id, message_id = p_message_id, posted_at = now()
  WHERE edition = v_settings.edition AND posted_at IS NULL;
  RETURN FOUND;
END;
$$;

/** The send failed: drop the claim so the next start tries again. Never drops a recorded post. */
CREATE OR REPLACE FUNCTION public.elemental_bot_voice_notice_release(p_guild_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  DELETE FROM public.elemental_voice_notice_posts WHERE edition = v_settings.edition AND posted_at IS NULL;
  RETURN FOUND;
END;
$$;

/**
 * HAC-122: deletes the edition's voice log, every stay, span and choice, so
 * nothing in it says who anyone was. Due by 11 Jan 2027 (30 days after Demo
 * Day). Not automatic: a staff member runs it with the service role, e.g.
 * SELECT public.elemental_voice_forget('elemental-2026', 'forget voice elemental-2026');
 * With the choices gone the bot logs nobody, even if ELEMENTAL_VOICE_LOG is
 * still set. Takes the edition row first, the same lock order as every write.
 */
CREATE OR REPLACE FUNCTION public.elemental_voice_forget(p_edition text, p_confirm text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sessions integer;
  v_choices integer;
BEGIN
  IF p_confirm IS DISTINCT FROM 'forget voice ' || p_edition THEN
    PERFORM public.elemental__fail('bad_confirm');
  END IF;
  PERFORM 1 FROM public.elemental_editions WHERE key = p_edition FOR UPDATE;
  DELETE FROM public.elemental_voice_sessions WHERE edition = p_edition;
  GET DIAGNOSTICS v_sessions = ROW_COUNT;
  DELETE FROM public.elemental_voice_consents WHERE edition = p_edition;
  GET DIAGNOSTICS v_choices = ROW_COUNT;
  RETURN jsonb_build_object('sessions', v_sessions, 'choices', v_choices);
END;
$$;

/**
 * Staff page totals: how many said ok, not ok, and (of the edition's linked
 * Discord accounts) have not answered. Counts only, never who.
 */
CREATE OR REPLACE FUNCTION public.elemental_voice_consent_totals(p_edition text)
RETURNS TABLE (ok integer, not_ok integer, unanswered integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    (SELECT count(*) FROM public.elemental_voice_consents WHERE edition = p_edition AND choice = 'ok')::integer,
    (SELECT count(*) FROM public.elemental_voice_consents WHERE edition = p_edition AND choice = 'not_ok')::integer,
    (SELECT count(DISTINCT m.discord_user_id) FROM public.elemental_members m
     WHERE m.edition = p_edition AND m.discord_user_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM public.elemental_voice_consents c WHERE c.edition = p_edition AND c.discord_user_id = m.discord_user_id))::integer;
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

  -- Only people whose current choice is "ok" (20261208000000_elemental_voice_consent.sql).
  -- FOR SHARE on their choice row, after the edition lock and before any stay:
  -- a "not ok" being saved waits for this write, then deletes it, or this sees it.
  IF NOT public.elemental__voice_consented(p_settings.edition, p_user_id) THEN
    RETURN 'no_consent';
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
    -- A live event is the moment they moved. A resync only shows they are no
    -- longer here: the move happened some time after the last sighting, so the
    -- stay ends there (Grok review: a missed move was credited to the old room).
    PERFORM public.elemental__voice_close(
      v_open.id, CASE WHEN p_opened_by = 'resync' THEN v_open.last_seen_at ELSE p_at END,
      CASE WHEN p_channel_id IS NULL THEN 'left' ELSE 'moved' END);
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
      -- Only people not in voice at all: someone present in another room is
      -- moved by elemental__voice_apply below, which takes their choice lock
      -- before their stay's, the same order as a "not ok" being saved.
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(coalesce(p_present, '[]'::jsonb)) e
        WHERE e ->> 'user_id' = s.discord_user_id)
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
    DELETE FROM public.elemental_voice_consents WHERE edition = NEW.key;
  END IF;
  RETURN NEW;
END;
$$;

-- Grants, as every Elemental migration sets them.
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
        'elemental__voice_consented', 'elemental__voice_apply', 'elemental__voice_purge_trigger',
        'elemental_bot_voice_resync', 'elemental_bot_voice_consent_set', 'elemental_voice_consent_totals',
        'elemental_bot_voice_notice_claim', 'elemental_bot_voice_notice_posted', 'elemental_bot_voice_notice_release',
        'elemental_voice_forget')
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
