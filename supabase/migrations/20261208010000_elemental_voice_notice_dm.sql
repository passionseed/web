-- Voice-log notice by DM (HAC-117, Big 2026-12-07: "when they join voice just
-- let bot dm them"). When someone who has not answered the notice is in a team
-- voice room, the bot DMs them the notice once per edition, ever.
--
-- What is stored about a person who has not agreed: only that they were
-- asked, when, and whether the DM was delivered. Never which room or for how
-- long (the room is checked, not kept).
--
-- Additive and idempotent: one new table (RLS on, admins read), two bot
-- functions, and elemental_voice_forget and the purge trigger replaced in place
-- so they delete the asks too. Lock order: the edition row, then the person's
-- choice row, then their ask row.

CREATE TABLE IF NOT EXISTS public.elemental_voice_notice_asks (
  edition text NOT NULL REFERENCES public.elemental_editions (key) ON DELETE CASCADE,
  discord_user_id text NOT NULL CHECK (public.elemental__is_snowflake(discord_user_id)),
  asked_at timestamptz NOT NULL DEFAULT now(),
  -- sending: claimed, not confirmed (a crash mid-send is never retried);
  -- sent: delivered; closed: Discord refused (DMs closed), never retried;
  -- failed: another error, never retried.
  outcome text NOT NULL DEFAULT 'sending' CHECK (outcome IN ('sending', 'sent', 'closed', 'failed')),
  outcome_at timestamptz NULL,
  PRIMARY KEY (edition, discord_user_id)
);

DO $$
BEGIN
  ALTER TABLE public.elemental_voice_notice_asks ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON TABLE public.elemental_voice_notice_asks FROM PUBLIC, anon, authenticated, elemental_bot;
  GRANT ALL ON TABLE public.elemental_voice_notice_asks TO service_role;
  DROP POLICY IF EXISTS "admins read elemental_voice_notice_asks" ON public.elemental_voice_notice_asks;
  CREATE POLICY "admins read elemental_voice_notice_asks" ON public.elemental_voice_notice_asks FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
END;
$$;

/**
 * Before the bot DMs the notice: 'go' (claimed, send now), 'answered' (they
 * chose already, never DM), 'asked' (asked before, never again), 'not_team_room'
 * (only team voice rooms count, as for the log) or 'purged'. The room is
 * checked here and never stored.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_voice_notice_dm_claim(p_guild_id text, p_user_id text, p_channel_id text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_choice text;
  v_inserted text;
BEGIN
  IF NOT public.elemental__is_snowflake(p_user_id) OR NOT public.elemental__is_snowflake(p_channel_id) THEN
    PERFORM public.elemental__fail('bad_id');
  END IF;
  IF NOT public.elemental__voice_edition_open(v_settings.edition) THEN
    RETURN 'purged';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.elemental_teams WHERE edition = v_settings.edition AND discord_voice_channel_id = p_channel_id
  ) THEN
    RETURN 'not_team_room';
  END IF;
  SELECT choice INTO v_choice FROM public.elemental_voice_consents
  WHERE edition = v_settings.edition AND discord_user_id = p_user_id
  FOR SHARE;
  IF v_choice IS NOT NULL THEN
    RETURN 'answered';
  END IF;
  INSERT INTO public.elemental_voice_notice_asks (edition, discord_user_id)
  VALUES (v_settings.edition, p_user_id)
  ON CONFLICT (edition, discord_user_id) DO NOTHING
  RETURNING discord_user_id INTO v_inserted;
  RETURN CASE WHEN v_inserted IS NULL THEN 'asked' ELSE 'go' END;
END;
$$;

/**
 * After the send: 'sent', 'closed' or 'failed' are kept (never retried);
 * 'release' drops a claim that was never sent (Discord rate-limited the bot
 * before sending), so a later join asks again. true when a row changed.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_voice_notice_dm_result(p_guild_id text, p_user_id text, p_outcome text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  IF NOT public.elemental__is_snowflake(p_user_id) THEN
    PERFORM public.elemental__fail('bad_id');
  END IF;
  IF p_outcome = 'release' THEN
    DELETE FROM public.elemental_voice_notice_asks
    WHERE edition = v_settings.edition AND discord_user_id = p_user_id AND outcome = 'sending';
    RETURN FOUND;
  END IF;
  IF p_outcome IS NULL OR p_outcome NOT IN ('sent', 'closed', 'failed') THEN
    PERFORM public.elemental__fail('bad_outcome');
  END IF;
  UPDATE public.elemental_voice_notice_asks SET outcome = p_outcome, outcome_at = now()
  WHERE edition = v_settings.edition AND discord_user_id = p_user_id AND outcome = 'sending';
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.elemental_voice_forget(p_edition text, p_confirm text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sessions integer;
  v_choices integer;
  v_asks integer;
BEGIN
  IF p_confirm IS DISTINCT FROM 'forget voice ' || p_edition THEN
    PERFORM public.elemental__fail('bad_confirm');
  END IF;
  PERFORM 1 FROM public.elemental_editions WHERE key = p_edition FOR UPDATE;
  DELETE FROM public.elemental_voice_sessions WHERE edition = p_edition;
  GET DIAGNOSTICS v_sessions = ROW_COUNT;
  DELETE FROM public.elemental_voice_consents WHERE edition = p_edition;
  GET DIAGNOSTICS v_choices = ROW_COUNT;
  DELETE FROM public.elemental_voice_notice_asks WHERE edition = p_edition;
  GET DIAGNOSTICS v_asks = ROW_COUNT;
  RETURN jsonb_build_object('sessions', v_sessions, 'choices', v_choices, 'asks', v_asks);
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
    DELETE FROM public.elemental_voice_notice_asks WHERE edition = NEW.key;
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
      AND p.proname IN (
        'elemental_bot_voice_notice_dm_claim', 'elemental_bot_voice_notice_dm_result',
        'elemental_voice_forget', 'elemental__voice_purge_trigger')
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
