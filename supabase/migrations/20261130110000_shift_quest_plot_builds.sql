-- SHIFT High Island: build what you want on your plot, one piece at a time
-- (code name builds).
--
-- Founder, 2026-11-29: "let them pick what to build, one by one ... not just
-- trees." A reason to come back each day without a mentor. The tree still
-- grows only when a mentor approves a main quest (components/shift/island/
-- AGENTS.md); pieces never change the stage, a gate, a coin or a gift.
--
--   * Each distinct Bangkok day of the active season on which a member wrote a
--     daily line (a journal note whose learned text has at least 10
--     characters, the roots rule of 20261113090000) earns that member one
--     piece. Pieces placed in the season are never more than pieces earned.
--     No streak, no expiry, nothing taken away: an earned piece waits until
--     it is placed, and a placed piece stays on the plot after the season.
--   * A plot (one per project, as shift_quest_plots) has six spots around its
--     tree. A member picks a piece from a small catalog
--     (shift_quest__build_max_level): flowers, garden, hut, workbench, bench,
--     lamp, well. A new piece takes the lowest free spot (1 left far, 2 right
--     far, 3 left, 4 right, 5 left near, 6 right near: the website draws them
--     there). Placing a piece the plot already has raises its level by one,
--     in its own spot, up to the piece's highest level. Any active teammate
--     builds on the team's plot with their own pieces.
--   * Undo: the member's own last placement, the same Bangkok day, while no
--     teammate has built on top of it (it is still its spot's highest level).
--   * Others see a plot's pieces only where they see its tree: the team's own
--     members always, everyone else only once every active member agreed to
--     show the plot (shift_quest__name_visible). A plain plot shows no pieces,
--     as it shows no stage (bot/src/quests/island/scene.ts arrange()).
--
-- This file adds:
--
--   * shift_quest_plot_builds: one row per placement (project, the member who
--     placed it, piece, level, spot, placed_at). A spot's piece is its level-1
--     row; its level is its highest row. Unique (project, spot, level) and
--     (project, piece, level), so a race can never put one piece in two spots
--     or two pieces in one. Row level security on, no policies, service_role
--     only, as every other quest table.
--   * shift_quest__build_line_days(member, from, to): the distinct Bangkok days
--     in [from, to] with a qualifying line. A thin stand-in for the data
--     lane's shift_quest__line_days(member) (20261130100000+, not merged when
--     this was written): once that lands, this body can call it, same answer.
--   * shift_quest_builds(actor) (website only): {open, project, spots, earned,
--     placed, pieces, undo, island}. open: an active season covers today and
--     the caller is an active member of a project that is not archived.
--     earned and placed count this season only (0 outside one). pieces: the
--     caller's plot, [{piece, level, spot}] by spot. undo: {piece, level} of
--     the placement shift_quest_build_undo would take back, or null. island:
--     [{slot, pieces}] for every drawn plot with pieces the caller may see
--     (their own, and fully consented ones), by slot. Never a member id, a
--     name or who placed what. Refused before /start ('sq:not_started', as
--     shift_quest_away_state); a member without a project (a hackathon
--     player) gets project false, no pieces and the island.
--   * shift_quest_build_place(actor, piece) (website only): 'sq:not_started',
--     'sq:no_project' (no current project, not active on it, or archived),
--     'sq:bad_input' (not a catalog piece), 'sq:build_closed' (no active
--     season covers today), 'sq:no_pieces' (placed = earned), 'sq:piece_maxed'
--     (the plot's piece is at its highest level), 'sq:plot_full' (a new piece
--     and no free spot). Locks the project's plot, then the member (the lock
--     order of 20261111090700). Audited build_place. Returns the state.
--   * shift_quest_build_undo(actor) (website only): 'sq:not_started',
--     'sq:no_project', 'sq:nothing_to_undo'. Deletes that one row, audited
--     build_undo. Returns the state.
--
-- Not changed here, on purpose: the schema version (three lanes are adding
-- migrations this week; the website treats a missing function, SQLSTATE
-- 42883, as "no builds yet" and logs it once), the bot (it never draws
-- pieces: the Discord PNG keeps its pinned hash), and shift_quest__island_
-- erase / __island_export / shift_quest_admin_reset_self (a placement row
-- holds only the member's uuid, which erasure already anonymizes; a later
-- file may add builds to /data and the self-reset).
--
-- Grants are per function, with no grant loop: the three entry points are the
-- website's only; every helper (shift_quest__build_*) is nobody's. Any later
-- file that repeats the bot grant loop of 20261111090600_shift_quest_bot_role
-- must exclude them, and any later web allowlist must list them. Mirrored in
-- supabase/tests/shift_quests/run-local.sh (check_privileges), db_rules.ts,
-- web_board.ts, web_canvas.ts, builds.ts and
-- docs/runbooks/shift-high-island-checks.sql.
--
-- Prod-first apply: additive and idempotent (CREATE TABLE IF NOT EXISTS,
-- CREATE INDEX IF NOT EXISTS, CREATE OR REPLACE). Never references the
-- whiteboard tables or auth.users: the quest sandbox has neither. Apply after
-- 20261121090000 (it uses nothing newer than 20261111090800's seasons).

-- ---------------------------------------------------------------------------
-- The placements
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.shift_quest_plot_builds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Keyed like shift_quest_plots: the project's plot.
  project_id uuid NOT NULL REFERENCES public.shift_quest_projects(id) ON DELETE CASCADE,
  -- Who placed it: counts against their own earned pieces. Never shown.
  member_id uuid NOT NULL REFERENCES public.shift_quest_members(id),
  -- A catalog key (shift_quest__build_max_level); the functions check it.
  piece text NOT NULL CHECK (piece ~ '^[a-z]{2,20}$'),
  level smallint NOT NULL CHECK (level BETWEEN 1 AND 5),
  -- Where it stands around the tree, 1..6 (see the header).
  spot smallint NOT NULL CHECK (spot BETWEEN 1 AND 6),
  placed_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS shift_quest_plot_builds_spot_level
  ON public.shift_quest_plot_builds (project_id, spot, level);
CREATE UNIQUE INDEX IF NOT EXISTS shift_quest_plot_builds_piece_level
  ON public.shift_quest_plot_builds (project_id, piece, level);
CREATE INDEX IF NOT EXISTS shift_quest_plot_builds_member
  ON public.shift_quest_plot_builds (member_id, placed_at);

COMMENT ON TABLE public.shift_quest_plot_builds IS
  'SHIFT High Island: pieces students placed around their team''s tree, one row per placement (a repeat raises the level). Earned one per Bangkok day with a daily line; never lost.';

ALTER TABLE public.shift_quest_plot_builds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shift_quest_plot_builds FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.shift_quest_plot_builds TO service_role;

-- The daily-line count reads a member's notes by day.
CREATE INDEX IF NOT EXISTS shift_quest_progress_member_notes
  ON public.shift_quest_progress (member_id, created_at) WHERE kind = 'note';

-- ---------------------------------------------------------------------------
-- Helpers (double underscore: no login runs them)
-- ---------------------------------------------------------------------------

/** How many spots a plot has around its tree. */
CREATE OR REPLACE FUNCTION public.shift_quest__build_spots()
RETURNS smallint
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 6::smallint;
$$;

/** A catalog piece's highest level, or null for anything not in the catalog. */
CREATE OR REPLACE FUNCTION public.shift_quest__build_max_level(p_piece text)
RETURNS smallint
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT (CASE p_piece
    WHEN 'flowers' THEN 3
    WHEN 'garden' THEN 3
    WHEN 'hut' THEN 3
    WHEN 'workbench' THEN 2
    WHEN 'bench' THEN 2
    WHEN 'lamp' THEN 2
    WHEN 'well' THEN 1
  END)::smallint;
$$;

/**
 * Distinct Bangkok days in [p_from, p_to] on which the member wrote a daily
 * line: a journal note whose learned text has at least 10 characters (the
 * roots rule). Stand-in for the data lane's shift_quest__line_days.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__build_line_days(p_member uuid, p_from date, p_to date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(DISTINCT (g.created_at AT TIME ZONE 'Asia/Bangkok')::date)::integer
  FROM public.shift_quest_progress g
  WHERE g.member_id = p_member
    AND g.kind = 'note'
    AND char_length(COALESCE(g.learned, '')) >= 10
    AND p_from IS NOT NULL AND p_to IS NOT NULL
    AND g.created_at >= public.shift_quest__bkk_start(p_from)
    AND g.created_at < public.shift_quest__bkk_end(p_to);
$$;

/** A plot's pieces as drawn: [{piece, level, spot}] by spot, each spot at its highest level. */
CREATE OR REPLACE FUNCTION public.shift_quest__build_pieces(p_project uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('piece', x.piece, 'level', x.level, 'spot', x.spot) ORDER BY x.spot),
    '[]'::jsonb
  )
  FROM (
    SELECT DISTINCT ON (b.spot) b.spot, b.piece, b.level
    FROM public.shift_quest_plot_builds b
    WHERE b.project_id = p_project
    ORDER BY b.spot, b.level DESC
  ) x;
$$;

/** The caller's project when they may build on it: current, active on it, not archived. Else null. */
CREATE OR REPLACE FUNCTION public.shift_quest__build_project(p_member uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id
  FROM public.shift_quest_members m
  JOIN public.shift_quest_projects p ON p.id = m.current_project_id AND p.archived_at IS NULL
  JOIN public.shift_quest_project_members pm
    ON pm.project_id = p.id AND pm.member_id = m.id AND pm.status = 'active'
  WHERE m.id = p_member;
$$;

/**
 * The member's earned and placed pieces this season, and whether a season
 * covers today. Outside an active season: open false, both 0.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__build_counts(p_member uuid, OUT live boolean, OUT earned integer, OUT placed integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_season public.shift_quest_seasons := public.shift_quest__active_season();
  v_today date := public.shift_quest__bkk_today();
BEGIN
  live := v_season.id IS NOT NULL AND v_today BETWEEN v_season.starts_on AND v_season.ends_on;
  earned := 0;
  placed := 0;
  IF v_season.id IS NULL THEN
    RETURN;
  END IF;
  earned := public.shift_quest__build_line_days(p_member, v_season.starts_on, LEAST(v_today, v_season.ends_on));
  SELECT count(*)::integer INTO placed
  FROM public.shift_quest_plot_builds b
  WHERE b.member_id = p_member
    AND b.placed_at >= public.shift_quest__bkk_start(v_season.starts_on)
    AND b.placed_at < public.shift_quest__bkk_end(v_season.ends_on);
END;
$$;

/**
 * The placement shift_quest_build_undo would take back: the member's own
 * latest placement on the project, made today (Bangkok), while it is still
 * its spot's highest level. Null otherwise.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__build_undoable(p_member uuid, p_project uuid)
RETURNS public.shift_quest_plot_builds
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_last public.shift_quest_plot_builds;
BEGIN
  SELECT * INTO v_last
  FROM public.shift_quest_plot_builds b
  WHERE b.project_id = p_project AND b.member_id = p_member
  ORDER BY b.placed_at DESC, b.level DESC
  LIMIT 1;
  IF NOT FOUND
     OR v_last.placed_at < public.shift_quest__bkk_start(public.shift_quest__bkk_today())
     OR EXISTS (
       SELECT 1 FROM public.shift_quest_plot_builds x
       WHERE x.project_id = p_project AND x.spot = v_last.spot AND x.level > v_last.level
     ) THEN
    RETURN NULL;
  END IF;
  RETURN v_last;
END;
$$;

/** The state every builds function answers with (see the header). */
CREATE OR REPLACE FUNCTION public.shift_quest__build_json(p_member uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_project uuid := public.shift_quest__build_project(p_member);
  v_counts record;
  v_undo public.shift_quest_plot_builds;
  v_island jsonb;
BEGIN
  SELECT * INTO v_counts FROM public.shift_quest__build_counts(p_member);
  IF v_project IS NOT NULL THEN
    v_undo := public.shift_quest__build_undoable(p_member, v_project);
  END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('slot', pl.slot, 'pieces', public.shift_quest__build_pieces(pl.project_id))
           ORDER BY pl.slot), '[]'::jsonb)
  INTO v_island
  FROM public.shift_quest_plots pl
  JOIN public.shift_quest_projects p ON p.id = pl.project_id AND p.archived_at IS NULL
  WHERE EXISTS (SELECT 1 FROM public.shift_quest_plot_builds b WHERE b.project_id = pl.project_id)
    AND (public.shift_quest__is_teammate(pl.project_id, p_member) OR public.shift_quest__name_visible(pl.project_id));
  RETURN jsonb_build_object(
    'open', v_counts.live AND v_project IS NOT NULL,
    'project', v_project IS NOT NULL,
    'spots', public.shift_quest__build_spots(),
    'earned', v_counts.earned,
    'placed', v_counts.placed,
    'pieces', CASE WHEN v_project IS NULL THEN '[]'::jsonb ELSE public.shift_quest__build_pieces(v_project) END,
    'undo', CASE WHEN v_undo.id IS NULL THEN NULL
                 ELSE jsonb_build_object('piece', v_undo.piece, 'level', v_undo.level) END,
    'island', v_island
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- The website's three entry points
-- ---------------------------------------------------------------------------

/** The caller's builds and the island's shown pieces. Refused before /start. */
CREATE OR REPLACE FUNCTION public.shift_quest_builds(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
BEGIN
  IF v_member.onboarded_at IS NULL AND cardinality(v_member.roles) = 0 THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  RETURN public.shift_quest__build_json(v_member.id);
END;
$$;

/** Place one earned piece on the caller's team plot: a new piece in the next free spot, or the next level. */
CREATE OR REPLACE FUNCTION public.shift_quest_build_place(p_actor text, p_piece text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
  v_project uuid;
  v_max smallint := public.shift_quest__build_max_level(p_piece);
  v_counts record;
  v_spot smallint;
  v_level smallint;
BEGIN
  IF v_member.onboarded_at IS NULL THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  v_project := public.shift_quest__build_project(v_member.id);
  IF v_project IS NULL THEN
    PERFORM public.shift_quest__fail('no_project');
  END IF;
  IF v_max IS NULL THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;

  -- The project's plot, then the member: the island's lock order. Teammates building at once take
  -- turns on the plot; one member on two tabs takes turns on their own count.
  PERFORM public.shift_quest__lock_plot(v_project);
  PERFORM 1 FROM public.shift_quest_members WHERE id = v_member.id FOR NO KEY UPDATE;
  -- Still on the project after waiting for the locks.
  IF public.shift_quest__build_project(v_member.id) IS DISTINCT FROM v_project THEN
    PERFORM public.shift_quest__fail('no_project');
  END IF;

  SELECT * INTO v_counts FROM public.shift_quest__build_counts(v_member.id);
  IF NOT v_counts.live THEN
    PERFORM public.shift_quest__fail('build_closed');
  END IF;
  IF v_counts.placed >= v_counts.earned THEN
    PERFORM public.shift_quest__fail('no_pieces');
  END IF;

  SELECT b.spot, max(b.level) INTO v_spot, v_level
  FROM public.shift_quest_plot_builds b
  WHERE b.project_id = v_project AND b.piece = p_piece
  GROUP BY b.spot;
  IF v_spot IS NOT NULL THEN
    IF v_level >= v_max THEN
      PERFORM public.shift_quest__fail('piece_maxed');
    END IF;
    v_level := v_level + 1;
  ELSE
    SELECT s::smallint INTO v_spot
    FROM generate_series(1, public.shift_quest__build_spots()) AS s
    WHERE NOT EXISTS (
      SELECT 1 FROM public.shift_quest_plot_builds b WHERE b.project_id = v_project AND b.spot = s
    )
    ORDER BY s
    LIMIT 1;
    IF v_spot IS NULL THEN
      PERFORM public.shift_quest__fail('plot_full');
    END IF;
    v_level := 1;
  END IF;

  INSERT INTO public.shift_quest_plot_builds (project_id, member_id, piece, level, spot)
  VALUES (v_project, v_member.id, p_piece, v_level, v_spot);
  PERFORM public.shift_quest__audit(v_member.id, 'build_place', 'project', v_project);
  RETURN public.shift_quest__build_json(v_member.id);
END;
$$;

/** Take back the caller's own last placement, the same Bangkok day, while nobody built on top of it. */
CREATE OR REPLACE FUNCTION public.shift_quest_build_undo(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
  v_project uuid;
  v_undo public.shift_quest_plot_builds;
BEGIN
  IF v_member.onboarded_at IS NULL THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  v_project := public.shift_quest__build_project(v_member.id);
  IF v_project IS NULL THEN
    PERFORM public.shift_quest__fail('no_project');
  END IF;

  PERFORM public.shift_quest__lock_plot(v_project);
  PERFORM 1 FROM public.shift_quest_members WHERE id = v_member.id FOR NO KEY UPDATE;

  v_undo := public.shift_quest__build_undoable(v_member.id, v_project);
  IF v_undo.id IS NULL THEN
    PERFORM public.shift_quest__fail('nothing_to_undo');
  END IF;
  DELETE FROM public.shift_quest_plot_builds WHERE id = v_undo.id;
  PERFORM public.shift_quest__audit(v_member.id, 'build_undo', 'project', v_project);
  RETURN public.shift_quest__build_json(v_member.id);
END;
$$;

-- ---------------------------------------------------------------------------
-- Privileges, per function (no grant loop here)
-- ---------------------------------------------------------------------------

-- Helpers: no login runs them, service_role included (as every helper since
-- 20261113173515). Supabase's default privileges grant every new function to
-- anon, authenticated and service_role, and Postgres to PUBLIC: take those back.
REVOKE ALL ON FUNCTION
  public.shift_quest__build_spots(),
  public.shift_quest__build_max_level(text),
  public.shift_quest__build_line_days(uuid, date, date),
  public.shift_quest__build_pieces(uuid),
  public.shift_quest__build_project(uuid),
  public.shift_quest__build_counts(uuid),
  public.shift_quest__build_undoable(uuid, uuid),
  public.shift_quest__build_json(uuid)
FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;

-- The website's only. A later pass of the earlier grant loops would give them to the bot: take that back.
REVOKE ALL ON FUNCTION
  public.shift_quest_builds(text),
  public.shift_quest_build_place(text, text),
  public.shift_quest_build_undo(text)
FROM PUBLIC, anon, authenticated, shift_quest_bot;
GRANT EXECUTE ON FUNCTION
  public.shift_quest_builds(text),
  public.shift_quest_build_place(text, text),
  public.shift_quest_build_undo(text)
TO service_role;

-- Skipped where the web role does not exist (it is made by
-- 20261111090900_shift_quests_board).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shift_quest_web') THEN
    REVOKE ALL ON FUNCTION
      public.shift_quest__build_spots(),
      public.shift_quest__build_max_level(text),
      public.shift_quest__build_line_days(uuid, date, date),
      public.shift_quest__build_pieces(uuid),
      public.shift_quest__build_project(uuid),
      public.shift_quest__build_counts(uuid),
      public.shift_quest__build_undoable(uuid, uuid),
      public.shift_quest__build_json(uuid)
    FROM shift_quest_web;
    GRANT EXECUTE ON FUNCTION
      public.shift_quest_builds(text),
      public.shift_quest_build_place(text, text),
      public.shift_quest_build_undo(text)
    TO shift_quest_web;
  END IF;
END;
$$;
