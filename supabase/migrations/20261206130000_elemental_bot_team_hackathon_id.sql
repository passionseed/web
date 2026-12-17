-- Elemental: the staff DM (bot/src/elemental/features/vcboard.ts) links each
-- team's staff notes page, /hackathon/elemental/team-notes/<hackathon_team_id>.
-- The bot reads teams only through elemental_bot_* functions, and none
-- returned hackathon_team_id. Additive and safe to run again: one new
-- read-only function. The bot works without it (the DM says the team has no
-- notes page), so this may be applied before or after the bot deploy.

/**
 * The web team (hackathon_event_teams.id) an Elemental team of this guild's
 * edition was mirrored from, or NULL (a team made in Discord, or no such
 * team). Ids only.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_team_hackathon_id(p_guild_id text, p_team_id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  RETURN (
    SELECT hackathon_team_id FROM public.elemental_teams
    WHERE id = p_team_id AND edition = v_settings.edition
  );
END;
$$;

-- As every elemental_bot_* function: the bot role and service_role, never PUBLIC, anon or authenticated.
REVOKE ALL ON FUNCTION public.elemental_bot_team_hackathon_id(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.elemental_bot_team_hackathon_id(text, uuid) TO service_role, elemental_bot;
