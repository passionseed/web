-- Elemental: a team that worked on its own board today counts as checked in.
--
-- Founder decision 2026-12-05 ("use whiteboard version update as check in"):
-- until now only /checkin, a /tester entry or a finished lesson counted. On
-- Sat 5 Dec 51 teams typed /checkin while far more edited their team board.
--
-- A board edit counts when a save that changed the team's own board
-- (public.whiteboard_changes on its elemental_boards row) was made by one of
-- the team's own students: an elemental_members row on that team, not staff,
-- whose Discord id maps to the saver's login (auth.identities, the same mapping
-- the board-access sync uses). Host and Safety are editors on team boards (to
-- remove notes) and the bot's seed account owns them, so a board editor alone
-- is not enough: staff, mentor and bot saves never check a team in.
--
-- elemental_board_edit_days(p_edition, p_from, p_to): one row per (team, Bangkok
-- day) with such an edit between p_from and p_to (both days included). Numbers
-- and ids only. Used by the nightly card count (elemental_bot_totals), the
-- 21:00 nudge (elemental_bot_teams_to_nudge, which now skips those teams) and
-- the problem owners' feed (lib/supabase/elemental-owner-feed.ts, service role).
--
-- Cost: per edition board, idx_whiteboard_changes_board (whiteboard_id,
-- created_at) for the window, then one membership lookup per distinct saver.
-- SECURITY DEFINER (owner) so the service-role owner feed can read
-- auth.identities through it; it returns team ids and days only.

CREATE OR REPLACE FUNCTION public.elemental_board_edit_days(p_edition text, p_from date, p_to date)
RETURNS TABLE (team_id uuid, day date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT b.team_id, (c.created_at AT TIME ZONE 'Asia/Bangkok')::date
  FROM public.elemental_boards b
  JOIN public.whiteboard_changes c ON c.whiteboard_id = b.board_id
  WHERE b.edition = p_edition
    AND b.team_id IS NOT NULL
    AND c.created_at >= (p_from::timestamp AT TIME ZONE 'Asia/Bangkok')
    AND c.created_at < ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Bangkok')
    AND c.user_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.elemental_members m
      JOIN auth.identities i ON i.provider = 'discord' AND i.provider_id = m.discord_user_id
      WHERE m.edition = p_edition AND m.team_id = b.team_id AND NOT m.is_staff AND i.user_id = c.user_id
    );
$$;

REVOKE ALL ON FUNCTION public.elemental_board_edit_days(text, date, date) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_board_edit_days(text, date, date) TO service_role;

CREATE OR REPLACE FUNCTION public.elemental_bot_teams_to_nudge(p_guild_id text, p_day date DEFAULT NULL)
RETURNS TABLE (team_id uuid, slot integer, channel_id text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_day date := coalesce(p_day, (now() AT TIME ZONE 'Asia/Bangkok')::date);
  v_start timestamptz := v_day::timestamp AT TIME ZONE 'Asia/Bangkok';
  v_end timestamptz := (v_day + 1)::timestamp AT TIME ZONE 'Asia/Bangkok';
BEGIN
  RETURN QUERY
  WITH edited AS (
    SELECT d.team_id FROM public.elemental_board_edit_days(v_settings.edition, v_day, v_day) d
  )
  SELECT t.id, t.slot, t.discord_channel_id
  FROM public.elemental_teams t
  WHERE t.edition = v_settings.edition
    AND public.elemental__is_live(t.status)
    AND t.discord_channel_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.elemental_checkins c WHERE c.team_id = t.id AND c.day = v_day)
    AND NOT EXISTS (SELECT 1 FROM public.elemental_tester_entries e
                    WHERE e.team_id = t.id AND e.removed_at IS NULL AND e.created_at >= v_start AND e.created_at < v_end)
    AND NOT EXISTS (SELECT 1 FROM public.elemental_lesson_progress p
                    WHERE p.team_id = t.id AND p.final AND p.finished_at >= v_start AND p.finished_at < v_end)
    AND NOT EXISTS (SELECT 1 FROM edited x WHERE x.team_id = t.id)
  ORDER BY t.slot;
END;
$$;

CREATE OR REPLACE FUNCTION public.elemental_bot_totals(p_edition text, p_day date DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_edition public.elemental_editions := public.elemental__edition(p_edition);
  v_day date := coalesce(p_day, (now() AT TIME ZONE 'Asia/Bangkok')::date);
  v_start timestamptz := v_day::timestamp AT TIME ZONE 'Asia/Bangkok';
  v_end timestamptz := (v_day + 1)::timestamp AT TIME ZONE 'Asia/Bangkok';
  v_per jsonb;
  v_levels jsonb := '{}'::jsonb;
  v_deltas jsonb := '{}'::jsonb;
  v_teams jsonb := '{}'::jsonb;
  v_top text;
  v_helped integer;
  v_helped_today integer;
  v_checked integer;
  r record;
BEGIN
  FOR r IN
    WITH els AS (
      SELECT e AS element, o FROM unnest(public.elemental__elements()) WITH ORDINALITY AS u(e, o)
    ), live AS (
      SELECT t.id, t.element FROM public.elemental_teams t
      WHERE t.edition = v_edition.key AND public.elemental__is_live(t.status)
    ), entries AS (
      SELECT l.element, e.created_at FROM public.elemental_tester_entries e
      JOIN live l ON l.id = e.team_id
      WHERE e.counted AND e.removed_at IS NULL AND e.created_at < v_end
    )
    SELECT els.element, els.o,
      (SELECT count(*) FROM entries x WHERE x.element = els.element)::integer AS level,
      (SELECT count(*) FROM entries x WHERE x.element = els.element AND x.created_at >= v_start)::integer AS delta,
      (SELECT count(*) FROM live l WHERE l.element = els.element)::integer AS teams
    FROM els ORDER BY els.o
  LOOP
    v_levels := v_levels || jsonb_build_object(r.element, r.level);
    v_deltas := v_deltas || jsonb_build_object(r.element, r.delta);
    v_teams := v_teams || jsonb_build_object(r.element, r.teams);
  END LOOP;

  SELECT e INTO v_top
  FROM unnest(public.elemental__elements()) WITH ORDINALITY AS u(e, o)
  WHERE (v_deltas ->> e)::integer > 0
  ORDER BY (v_deltas ->> e)::integer DESC, o
  LIMIT 1;

  SELECT coalesce(sum(value::integer), 0) INTO v_helped FROM jsonb_each_text(v_levels);
  SELECT coalesce(sum(value::integer), 0) INTO v_helped_today FROM jsonb_each_text(v_deltas);

  SELECT count(DISTINCT team_id) INTO v_checked FROM (
    SELECT c.team_id FROM public.elemental_checkins c WHERE c.edition = v_edition.key AND c.day = v_day
    UNION ALL
    SELECT e.team_id FROM public.elemental_tester_entries e
    WHERE e.edition = v_edition.key AND e.removed_at IS NULL AND e.created_at >= v_start AND e.created_at < v_end
    UNION ALL
    SELECT p.team_id FROM public.elemental_lesson_progress p
    WHERE p.edition = v_edition.key AND p.final AND p.team_id IS NOT NULL
      AND p.finished_at >= v_start AND p.finished_at < v_end
    UNION ALL
    SELECT d.team_id FROM public.elemental_board_edit_days(v_edition.key, v_day, v_day) d
  ) AS x
  WHERE EXISTS (SELECT 1 FROM public.elemental_teams t WHERE t.id = x.team_id AND public.elemental__is_live(t.status));

  v_per := jsonb_build_object('levels', v_levels, 'deltas', v_deltas, 'teams', v_teams);
  RETURN jsonb_build_object(
    'edition', v_edition.key,
    'day', v_day,
    'helped', v_helped,
    'helped_today', v_helped_today,
    'checked_in', v_checked,
    'teams_total', (SELECT coalesce(sum(value::integer), 0) FROM jsonb_each_text(v_teams)),
    'top_element', v_top) || v_per;
END;
$$;
