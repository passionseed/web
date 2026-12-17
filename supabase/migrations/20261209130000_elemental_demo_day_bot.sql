-- Elemental: the bot's Demo Day posts (Angpao, 2026-12-09; bot/src/elemental/features/demoday.ts).
--
-- One read-only function for the bot: every invited team with a channel, its members'
-- Discord ids, and the ids of members who haven't finished the form (no answer, or
-- coming without a parent's signature). Ids only, never names or answers. The posts
-- themselves are claimed through the existing elemental_bot_post_claim / _mark.
--
-- Additive and idempotent: one function, no table.

CREATE OR REPLACE FUNCTION public.elemental_bot_demo_day_teams(p_guild_id text)
RETURNS TABLE (team_id uuid, channel_id text, member_ids text[], pending_ids text[])
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
BEGIN
  RETURN QUERY
  SELECT
    t.id,
    t.discord_channel_id,
    coalesce(array_agg(m.discord_user_id ORDER BY m.discord_user_id)
      FILTER (WHERE m.discord_user_id IS NOT NULL AND NOT m.is_staff), '{}'),
    coalesce(array_agg(m.discord_user_id ORDER BY m.discord_user_id)
      FILTER (WHERE m.discord_user_id IS NOT NULL AND NOT m.is_staff
        AND (r.id IS NULL OR (r.attending AND r.parent_signed_at IS NULL))), '{}')
  FROM public.elemental_demo_day_invites i
  JOIN public.elemental_teams t ON t.id = i.team_id AND t.edition = i.edition
  JOIN public.elemental_members m ON m.team_id = t.id AND m.edition = t.edition
  LEFT JOIN public.elemental_demo_day_rsvps r
    ON r.edition = t.edition AND r.registration_member_id = m.registration_member_id
  WHERE i.edition = v_settings.edition
    AND i.revoked_at IS NULL
    AND t.status = 'active'
    AND t.discord_channel_id IS NOT NULL
  GROUP BY t.id, t.discord_channel_id;
END;
$$;

REVOKE ALL ON FUNCTION public.elemental_bot_demo_day_teams(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.elemental_bot_demo_day_teams(text) TO service_role, elemental_bot;
