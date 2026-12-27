-- SHIFT High skill tree from Discord (bot/src/elemental/features/shifthigh.ts).
--
-- Two functions the Elemental bot calls as elemental_bot, the login that may
-- execute elemental_bot_* functions and read no table. Discord ids map to
-- PassionSeed accounts through auth.identities (provider 'discord'), the same
-- mapping as the team boards (20261202190000). A Discord with no account is
-- "not linked": the bot then offers the /shift-high/discord page.
--
-- Same rules as the web (app/shift-high/actions.ts): only mentors (user_roles
-- admin, instructor, TA, passion-seed-team) see someone else's levels or grant
-- one, and every grant carries an evidence note. Students are mostly minors:
-- these functions return skill ids, levels and a station only, never a name,
-- email or contact.
--
-- Needs 20261219120000_shift_high_skills.sql (the tables). Additive and
-- idempotent: CREATE OR REPLACE only, no table changes.

-- The account a Discord id signed in with, or null.
CREATE OR REPLACE FUNCTION public.elemental__discord_user(p_discord_id text)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN (SELECT i.user_id FROM auth.identities i
          WHERE i.provider = 'discord' AND i.provider_id = p_discord_id
          ORDER BY i.created_at
          LIMIT 1);
END;
$$;

-- True when the account may grant SHIFT High levels (lib/shift-high/progress.ts MENTOR_ROLES).
CREATE OR REPLACE FUNCTION public.elemental__shift_high_mentor(p_user uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN p_user IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = p_user AND r.role::text IN ('admin', 'instructor', 'TA', 'passion-seed-team'));
END;
$$;

/**
 * What one Discord member may see of a SHIFT High student's progress.
 * p_viewer asks about p_target (the same id for "my skills").
 *
 * Returns {linked, mentor, target_linked, station, levels}:
 *   linked, mentor: the viewer has an account / is a mentor;
 *   target_linked: the target has an account (null when the viewer may not ask);
 *   station: the target's ship station 1-12, or null;
 *   levels: {skill_id: highest live level}.
 * A viewer who is not a mentor gets the target's progress only for themselves.
 * Errors: unknown_guild.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_shift_high_view(
  p_guild_id text, p_viewer text, p_target text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_viewer uuid;
  v_target uuid;
  v_mentor boolean;
  v_levels jsonb;
  v_station smallint;
BEGIN
  IF NOT public.elemental__is_snowflake(p_viewer) OR NOT public.elemental__is_snowflake(p_target) THEN
    PERFORM public.elemental__fail('bad_input');
  END IF;
  v_viewer := public.elemental__discord_user(p_viewer);
  v_mentor := public.elemental__shift_high_mentor(v_viewer);
  IF v_viewer IS NULL OR (p_target <> p_viewer AND NOT v_mentor) THEN
    RETURN jsonb_build_object('linked', v_viewer IS NOT NULL, 'mentor', v_mentor,
      'target_linked', null, 'station', null, 'levels', '{}'::jsonb);
  END IF;

  v_target := CASE WHEN p_target = p_viewer THEN v_viewer ELSE public.elemental__discord_user(p_target) END;
  IF v_target IS NULL THEN
    RETURN jsonb_build_object('linked', true, 'mentor', v_mentor,
      'target_linked', false, 'station', null, 'levels', '{}'::jsonb);
  END IF;

  SELECT coalesce(jsonb_object_agg(skill_id, lvl), '{}'::jsonb) INTO v_levels
  FROM (
    SELECT g.skill_id, max(g.level) AS lvl
    FROM public.shift_high_skill_grants g
    WHERE g.user_id = v_target AND g.revoked_at IS NULL
    GROUP BY g.skill_id
  ) s;
  SELECT p.station INTO v_station FROM public.shift_high_map_positions p WHERE p.user_id = v_target;

  RETURN jsonb_build_object('linked', true, 'mentor', v_mentor,
    'target_linked', true, 'station', v_station, 'levels', v_levels);
END;
$$;

/**
 * A mentor grants a student a level of a skill, with the evidence seen.
 * The bot checks the skill and level against lib/content/shift-high first;
 * SQL holds the same bounds as the table. Granting a level the student
 * already holds is a no-op, so a repeated press is safe.
 *
 * Returns {granted}: true when a new grant was saved, false when it was there.
 * Errors: unknown_guild, bad_input, not_linked (the mentor), not_mentor,
 * student_not_linked.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_shift_high_grant(
  p_guild_id text, p_mentor text, p_student text, p_skill_id text, p_level integer, p_evidence text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_mentor uuid;
  v_student uuid;
  v_evidence text := btrim(regexp_replace(coalesce(p_evidence, ''), '\s+', ' ', 'g'));
  v_id uuid;
BEGIN
  IF NOT public.elemental__is_snowflake(p_mentor) OR NOT public.elemental__is_snowflake(p_student)
     OR p_skill_id IS NULL OR p_skill_id !~ '^[a-z0-9-]{2,60}$'
     OR p_level IS NULL OR p_level NOT BETWEEN 1 AND 6
     OR char_length(v_evidence) NOT BETWEEN 1 AND 500 THEN
    PERFORM public.elemental__fail('bad_input');
  END IF;
  v_mentor := public.elemental__discord_user(p_mentor);
  IF v_mentor IS NULL THEN
    PERFORM public.elemental__fail('not_linked');
  END IF;
  IF NOT public.elemental__shift_high_mentor(v_mentor) THEN
    PERFORM public.elemental__fail('not_mentor');
  END IF;
  v_student := public.elemental__discord_user(p_student);
  IF v_student IS NULL THEN
    PERFORM public.elemental__fail('student_not_linked');
  END IF;

  INSERT INTO public.shift_high_skill_grants (user_id, skill_id, level, evidence, granted_by)
  VALUES (v_student, p_skill_id, p_level, v_evidence, v_mentor)
  ON CONFLICT (user_id, skill_id, level) WHERE revoked_at IS NULL DO NOTHING
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('granted', v_id IS NOT NULL);
END;
$$;

-- ---------------------------------------------------------------------------
-- Grants, for these four functions only: helpers for no one; the two
-- elemental_bot_* functions for elemental_bot and service_role.
-- ---------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.elemental__discord_user(text) FROM PUBLIC, anon, authenticated, elemental_bot, service_role;
REVOKE ALL ON FUNCTION public.elemental__shift_high_mentor(uuid) FROM PUBLIC, anon, authenticated, elemental_bot, service_role;
REVOKE ALL ON FUNCTION public.elemental_bot_shift_high_view(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.elemental_bot_shift_high_grant(text, text, text, text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.elemental_bot_shift_high_view(text, text, text) TO elemental_bot, service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_shift_high_grant(text, text, text, text, integer, text) TO elemental_bot, service_role;
