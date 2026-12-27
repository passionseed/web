-- Elemental hackathon (Dec 2026): one private voice room per team.
--
-- Next to each live team's text channel (water-03) the bot keeps a voice
-- channel of the same name in the same category (bot/src/elemental/channels.ts).
-- Only the team's students (2 or more) may connect. Host, Helper and Mentor
-- see that it exists but are denied Connect: voice is presence-based, so one
-- student alone in it with one adult would be a private 1:1 (AGENTS.md
-- safeguarding); adults talk to teams in the open mentor-N rooms instead.
--
-- What this adds, all additive and safe to run again:
--   * elemental_teams.discord_voice_channel_id: the team's voice room, and
--     voice_created_id, the bot's creation record for it (as
--     channel_created_id is for the text channel: /el dryrun-cleanup deletes
--     a voice room only when the bot made it for that team).
--   * elemental_bot_team_set_voice: the bot stores the room it made or synced.
--   * elemental__team_json: voice_channel_id and voice_created.
--   * elemental_bot_team_get: p_channel_id finds a team by either room.
--   * elemental_bot_teams_with_rooms: the channel audit's list with each
--     team's voice room, so it can find a missing or out-of-step one.
--   * elemental_bot_dryrun_cleanup: also lists each team's voice room.

ALTER TABLE public.elemental_teams ADD COLUMN IF NOT EXISTS discord_voice_channel_id text NULL
  CHECK (discord_voice_channel_id IS NULL OR public.elemental__is_snowflake(discord_voice_channel_id));
ALTER TABLE public.elemental_teams ADD COLUMN IF NOT EXISTS voice_created_id text NULL
  CHECK (voice_created_id IS NULL OR public.elemental__is_snowflake(voice_created_id));
CREATE UNIQUE INDEX IF NOT EXISTS elemental_teams_voice_channel_key
  ON public.elemental_teams (discord_voice_channel_id) WHERE discord_voice_channel_id IS NOT NULL;

/** The team as the bot sees it (Discord ids included; never sent to the web). */
CREATE OR REPLACE FUNCTION public.elemental__team_json(p_team_id uuid)
RETURNS jsonb
LANGUAGE sql
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'team_id', t.id,
    'edition', t.edition,
    'status', t.status,
    'slot', t.slot,
    'element', t.element,
    'project_name', t.project_name,
    'channel_id', t.discord_channel_id,
    'voice_channel_id', t.discord_voice_channel_id,
    'lit', t.lit_at IS NOT NULL,
    'reconcile_at', t.reconcile_at,
    'roster_version', t.roster_version,
    'channel_created', t.channel_created_id IS NOT NULL AND t.channel_created_id = t.discord_channel_id,
    'voice_created', t.voice_created_id IS NOT NULL AND t.voice_created_id = t.discord_voice_channel_id,
    'member_ids', coalesce((
      SELECT jsonb_agg(m.discord_user_id ORDER BY m.created_at, m.discord_user_id)
      FROM public.elemental_members m
      WHERE m.team_id = t.id AND m.discord_user_id IS NOT NULL AND public.elemental__is_live(t.status)
    ), '[]'::jsonb),
    'invites', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'discord_user_id', i.discord_user_id, 'state', i.state, 'is_creator', i.is_creator, 'expires_at', i.expires_at)
        ORDER BY i.is_creator DESC, i.created_at, i.discord_user_id)
      FROM public.elemental_team_invites i WHERE i.team_id = t.id
    ), '[]'::jsonb))
  FROM public.elemental_teams t WHERE t.id = p_team_id;
$$;

/**
 * The team's voice room was made or synced. Only for a team whose text
 * channel is already set (active); the bot syncs the text channel first.
 * p_created: the bot itself created p_channel_id just now (voice_created_id).
 * Errors: bad_channel, team_not_found, team_archived, channel_in_use.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_team_set_voice(
  p_guild_id text, p_team_id uuid, p_channel_id text, p_created boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_team public.elemental_teams;
BEGIN
  IF NOT public.elemental__is_snowflake(p_channel_id) THEN
    PERFORM public.elemental__fail('bad_channel');
  END IF;
  SELECT * INTO v_team FROM public.elemental_teams WHERE id = p_team_id AND edition = v_settings.edition FOR UPDATE;
  IF NOT FOUND OR v_team.status IN ('pending', 'channel_pending') THEN
    PERFORM public.elemental__fail('team_not_found');
  END IF;
  IF v_team.status = 'archived' THEN
    PERFORM public.elemental__fail('team_archived');
  END IF;
  IF p_channel_id = v_team.discord_channel_id
     OR EXISTS (SELECT 1 FROM public.elemental_teams WHERE discord_channel_id = p_channel_id) THEN
    PERFORM public.elemental__fail('channel_in_use');
  END IF;
  IF v_team.discord_voice_channel_id IS DISTINCT FROM p_channel_id THEN
    BEGIN
      UPDATE public.elemental_teams SET discord_voice_channel_id = p_channel_id, updated_at = now() WHERE id = v_team.id;
    EXCEPTION WHEN unique_violation THEN
      PERFORM public.elemental__fail('channel_in_use');
    END;
  END IF;
  IF p_created THEN
    UPDATE public.elemental_teams SET voice_created_id = p_channel_id WHERE id = v_team.id;
  END IF;
  RETURN public.elemental__team_json(v_team.id);
END;
$$;

/** One team by id, slot or channel (its text channel or its voice room; first one given wins), or NULL. */
CREATE OR REPLACE FUNCTION public.elemental_bot_team_get(
  p_guild_id text, p_team_id uuid DEFAULT NULL, p_slot integer DEFAULT NULL, p_channel_id text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_id uuid;
BEGIN
  IF p_team_id IS NOT NULL THEN
    SELECT id INTO v_id FROM public.elemental_teams WHERE id = p_team_id AND edition = v_settings.edition;
  ELSIF p_slot IS NOT NULL THEN
    SELECT id INTO v_id FROM public.elemental_teams WHERE slot = p_slot AND edition = v_settings.edition;
  ELSIF p_channel_id IS NOT NULL THEN
    SELECT id INTO v_id FROM public.elemental_teams
    WHERE (discord_channel_id = p_channel_id OR discord_voice_channel_id = p_channel_id) AND edition = v_settings.edition
    ORDER BY (discord_channel_id = p_channel_id) DESC NULLS LAST
    LIMIT 1;
  END IF;
  IF v_id IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN public.elemental__team_json(v_id);
END;
$$;

/**
 * elemental_bot_teams_with_channel plus each team's voice room (NULL until
 * the bot made it): active teams with a channel that are not already
 * flagged, with their members' Discord ids. The bot's channel audit reads
 * each member's roles and compares them with both rooms' member overwrites.
 * Ids only; no name. A new function, not a changed one: the core migration
 * must stay re-runnable, and it defines the old one's result columns.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_teams_with_rooms(p_guild_id text)
RETURNS TABLE (team_id uuid, channel_id text, voice_channel_id text, member_ids text[])
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  RETURN QUERY
  SELECT t.id, t.discord_channel_id, t.discord_voice_channel_id,
    coalesce((SELECT array_agg(m.discord_user_id ORDER BY m.created_at, m.discord_user_id)
              FROM public.elemental_members m WHERE m.team_id = t.id AND m.discord_user_id IS NOT NULL), '{}'::text[])
  FROM public.elemental_teams t
  WHERE t.edition = v_settings.edition AND t.status = 'active' AND t.discord_channel_id IS NOT NULL
    AND t.reconcile_at IS NULL
  ORDER BY t.slot;
END;
$$;

/**
 * /el dryrun-cleanup, rehearsal guilds only: archives every team, frees
 * their slots and members, and returns the channels the bot should delete
 * (each team's text channel and voice room, with the creation record of each).
 * p_confirm must equal the edition key.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_dryrun_cleanup(p_guild_id text, p_actor text, p_confirm text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_edition public.elemental_editions := public.elemental__edition(v_settings.edition);
  v_actor text := public.elemental__user(p_actor);
  v_teams jsonb;
BEGIN
  IF v_edition.kind <> 'rehearsal' THEN
    PERFORM public.elemental__fail('not_rehearsal');
  END IF;
  IF p_confirm IS DISTINCT FROM v_edition.key THEN
    PERFORM public.elemental__fail('bad_confirm');
  END IF;
  PERFORM public.elemental__lock(v_edition.key);
  -- created / voice_created: the bot itself made that room for this team
  -- (channel_created_id, voice_created_id); the bot deletes no other channel.
  SELECT coalesce(jsonb_agg(jsonb_build_object('team_id', id, 'slot', slot, 'channel_id', discord_channel_id,
    'created', channel_created_id IS NOT NULL AND channel_created_id = discord_channel_id,
    'voice_channel_id', discord_voice_channel_id,
    'voice_created', voice_created_id IS NOT NULL AND voice_created_id = discord_voice_channel_id) ORDER BY slot), '[]')
  INTO v_teams FROM public.elemental_teams WHERE edition = v_edition.key AND status <> 'archived';
  UPDATE public.elemental_team_invites i SET state = 'cancelled', responded_at = now()
  FROM public.elemental_teams t WHERE t.id = i.team_id AND t.edition = v_edition.key AND i.state = 'pending';
  UPDATE public.elemental_tester_entries SET counted = false WHERE edition = v_edition.key;
  UPDATE public.elemental_members SET team_id = NULL, updated_at = now() WHERE edition = v_edition.key;
  UPDATE public.elemental_teams
  SET status = 'archived', archived_at = coalesce(archived_at, now()), slot = NULL, lit_at = NULL, updated_at = now()
  WHERE edition = v_edition.key;
  PERFORM public.elemental__audit(v_edition.key, v_actor, 'dryrun_cleanup', NULL,
    jsonb_build_object('teams', jsonb_array_length(v_teams)));
  RETURN jsonb_build_object('edition', v_edition.key, 'teams', v_teams);
END;
$$;

-- Grants, as every Elemental migration sets them: elemental_bot_* to the bot
-- (and service_role), helpers to nobody, never PUBLIC, anon or authenticated.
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
        'elemental__team_json', 'elemental_bot_team_set_voice', 'elemental_bot_team_get',
        'elemental_bot_teams_with_rooms', 'elemental_bot_dryrun_cleanup')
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
