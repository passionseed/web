-- Elemental: the island grows with the evidence on each team's board.
--
-- Founder decision 2026-12-06: a team's tree stage is how many of its board's
-- seven evidence columns are filled (map, target, interview, problem, idea,
-- test, pitch: lib/elemental/board/contract.ts EVIDENCE_ZONES), not how many
-- /tester entries it logged. A column is filled under the rule the mentors'
-- and owners' evidence view already uses (lib/elemental/board/evidence.ts):
-- at least one written note that is not an untouched template and not
-- bot-written; the test column also counts a /tester entry.
--
-- The rule reads note text, so it runs in the bot (bot/src/elemental/
-- evidenceSync.ts, every 10 minutes and right before the nightly card), which
-- writes the result here:
--
--   elemental_teams.evidence_boxes  smallint bitmask, bit i = EVIDENCE_ZONES[i] (0..127)
--   elemental_teams.evidence_at     when evidence_boxes last changed (NULL: never)
--
-- elemental_bot_evidence_inputs(edition, after_slot, limit): one page of live
--   teams by slot, with the board elements the rule needs (only the fields
--   and element types readTeamBoard and noteTexts read: no freedraw points,
--   images, arrows, authors or edit times) and whether the team has a
--   counted, not-removed /tester entry. Paged because a whole edition's
--   boards are several MB (measured 2026-12-06: about 40 KB per team after
--   the projection, up to about 120 KB) and elemental_bot has a 10 s
--   statement_timeout.
-- elemental_bot_evidence_set(edition, rows): writes [{team_id, boxes}] for
--   live teams of that edition, only where the value changed.
--
-- The island's 'counted' (elemental__island and everything on it:
-- elemental_island_public, elemental_bot_island_state) is now the number of
-- filled columns, so stage = min(7, counted) = filled columns. Their return
-- columns stay exactly as they were: the SQL check re-runs every elemental
-- migration in order, and the core migration's CREATE OR REPLACE would fail on
-- a changed RETURNS TABLE. The bitmask itself is exposed by two new reads:
--
--   elemental_island_public_evidence(edition)  (service_role) the public
--     island's columns plus boxes
--   elemental_bot_island_evidence(edition)     (elemental_bot) the bot island
--     state's columns plus boxes and testers (counted, not-removed /tester
--     entries, for the judges' export)
--
-- elemental_bot_totals: 'levels' becomes filled columns per element (live
-- teams). helped, helped_today, deltas, top_element and checked_in still count
-- real tester conversations, exactly as before.
--
-- Additive and re-runnable: ADD COLUMN IF NOT EXISTS, a guarded CHECK, CREATE
-- OR REPLACE with unchanged signatures, explicit grants.

ALTER TABLE public.elemental_teams ADD COLUMN IF NOT EXISTS evidence_boxes smallint NOT NULL DEFAULT 0;
ALTER TABLE public.elemental_teams ADD COLUMN IF NOT EXISTS evidence_at timestamptz NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.elemental_teams'::regclass AND conname = 'elemental_teams_evidence_boxes_range'
  ) THEN
    ALTER TABLE public.elemental_teams
      ADD CONSTRAINT elemental_teams_evidence_boxes_range CHECK (evidence_boxes BETWEEN 0 AND 127);
  END IF;
END $$;

/** Filled columns in an evidence bitmask, 0..7 (bits above the seventh ignored). */
CREATE OR REPLACE FUNCTION public.elemental__boxes_filled(p_boxes integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE WHEN p_boxes IS NULL OR p_boxes <= 0 THEN 0
    ELSE (SELECT count(*)::integer FROM generate_series(0, 6) AS b WHERE (p_boxes >> b) & 1 = 1) END;
$$;

/**
 * The board elements the evidence rule reads, trimmed: live elements of the
 * types a note, a column, a frame or a note's text can be, with only the
 * fields lib/elemental/board/read.ts and note-text.ts look at. `text` is
 * dropped when it equals originalText (both readers then use originalText).
 */
CREATE OR REPLACE FUNCTION public.elemental__evidence_elements(p_elements jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', e -> 'id', 'type', e -> 'type',
      'x', e -> 'x', 'y', e -> 'y', 'width', e -> 'width', 'height', e -> 'height',
      'frameId', e -> 'frameId', 'containerId', e -> 'containerId',
      'originalText', e -> 'originalText',
      'customData', CASE WHEN jsonb_typeof(e -> 'customData') = 'object' THEN (
        SELECT coalesce(jsonb_object_agg(k.key, k.value), '{}'::jsonb)
        FROM jsonb_each(e -> 'customData') AS k
        WHERE k.key IN ('zone', 'section', 'template', 'elementalStarter', 'source', 'card',
                        'elementalTeam', 'elementalLabel', 'elementalHeader',
                        'zoneLabel', 'canvasHint', 'cardTitle', 'elementalDivider')
      ) END
    ) || CASE WHEN e -> 'text' IS DISTINCT FROM e -> 'originalText' THEN jsonb_build_object('text', e -> 'text') ELSE '{}'::jsonb END
    ORDER BY o), '[]'::jsonb)
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p_elements) = 'array' THEN p_elements ELSE '[]'::jsonb END) WITH ORDINALITY AS a(e, o)
  WHERE jsonb_typeof(e) = 'object'
    AND (e -> 'isDeleted') IS DISTINCT FROM 'true'::jsonb
    AND (e ->> 'type' IN ('frame', 'magicframe', 'rectangle', 'ellipse', 'diamond', 'text')
         OR (jsonb_typeof(e -> 'customData') = 'object' AND e -> 'customData' ? 'zone'));
$$;

REVOKE ALL ON FUNCTION public.elemental__boxes_filled(integer) FROM PUBLIC, anon, authenticated, service_role, elemental_bot;
REVOKE ALL ON FUNCTION public.elemental__evidence_elements(jsonb) FROM PUBLIC, anon, authenticated, service_role, elemental_bot;

-- ---------------------------------------------------------------------------
-- The bot's evidence sync: read one page, write what changed.
-- ---------------------------------------------------------------------------

/**
 * One page of the edition's live teams, by slot after p_after_slot (at most
 * p_limit, 1..60): the team, its stored bitmask, whether it has a counted,
 * not-removed /tester entry, and its board's trimmed elements ([] when it has
 * no board). Numbers, ids and board elements only: no names, no Discord ids.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_evidence_inputs(p_edition text, p_after_slot integer DEFAULT 0, p_limit integer DEFAULT 40)
RETURNS TABLE (team_id uuid, slot integer, boxes integer, has_tester boolean, elements jsonb)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_edition public.elemental_editions := public.elemental__edition(p_edition);
BEGIN
  RETURN QUERY
  SELECT t.id, t.slot, t.evidence_boxes::integer,
    EXISTS (SELECT 1 FROM public.elemental_tester_entries e WHERE e.team_id = t.id AND e.counted AND e.removed_at IS NULL),
    coalesce((SELECT public.elemental__evidence_elements(w.elements)
              FROM public.elemental_boards b JOIN public.whiteboards w ON w.id = b.board_id
              WHERE b.edition = t.edition AND b.team_id = t.id), '[]'::jsonb)
  FROM public.elemental_teams t
  WHERE t.edition = v_edition.key
    AND public.elemental__is_live(t.status)
    AND t.slot > coalesce(p_after_slot, 0)
  ORDER BY t.slot
  LIMIT least(greatest(coalesce(p_limit, 40), 1), 60);
END;
$$;

/**
 * Writes the evidence bitmask of many teams at once: p_rows is a JSON array
 * of {team_id, boxes} (at most 500, boxes a whole number 0..127). Anything
 * else refuses the whole call (el:bad_rows). Rows for a team that is not a
 * live team of the edition are skipped; a team listed twice keeps its last
 * row. Only a changed value is written (and stamps evidence_at), so repeating
 * a call is a no-op. Returns {updated, unchanged, skipped}.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_evidence_set(p_edition text, p_rows jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_edition public.elemental_editions := public.elemental__edition(p_edition);
  v_total integer;
  v_known integer;
  v_updated integer;
BEGIN
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) > 500 THEN
    PERFORM public.elemental__fail('bad_rows');
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_rows) AS r
    WHERE jsonb_typeof(r) <> 'object'
       OR jsonb_typeof(r -> 'team_id') IS DISTINCT FROM 'string'
       OR (r ->> 'team_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       OR jsonb_typeof(r -> 'boxes') IS DISTINCT FROM 'number'
       OR (r ->> 'boxes') !~ '^[0-9]{1,3}$'
       OR (r ->> 'boxes')::integer > 127
  ) THEN
    PERFORM public.elemental__fail('bad_rows');
  END IF;

  WITH input AS (
    SELECT DISTINCT ON ((r ->> 'team_id')::uuid) (r ->> 'team_id')::uuid AS team_id, (r ->> 'boxes')::smallint AS boxes
    FROM jsonb_array_elements(p_rows) WITH ORDINALITY AS a(r, o)
    ORDER BY (r ->> 'team_id')::uuid, o DESC
  ), known AS (
    SELECT i.team_id, i.boxes
    FROM input i JOIN public.elemental_teams t ON t.id = i.team_id
    WHERE t.edition = v_edition.key AND public.elemental__is_live(t.status)
  ), upd AS (
    UPDATE public.elemental_teams t
    SET evidence_boxes = k.boxes, evidence_at = now()
    FROM known k
    WHERE t.id = k.team_id AND t.evidence_boxes IS DISTINCT FROM k.boxes
    RETURNING t.id
  )
  SELECT (SELECT count(*) FROM input), (SELECT count(*) FROM known), (SELECT count(*) FROM upd)
  INTO v_total, v_known, v_updated;

  RETURN jsonb_build_object('updated', v_updated, 'unchanged', v_known - v_updated, 'skipped', v_total - v_known);
END;
$$;

REVOKE ALL ON FUNCTION public.elemental_bot_evidence_inputs(text, integer, integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_evidence_inputs(text, integer, integer) TO elemental_bot;
REVOKE ALL ON FUNCTION public.elemental_bot_evidence_set(text, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_evidence_set(text, jsonb) TO elemental_bot;

-- ---------------------------------------------------------------------------
-- The island: counted = filled columns.
-- ---------------------------------------------------------------------------

/** The island rows with the evidence bitmask and tester count: live teams only, no Discord ids. */
CREATE OR REPLACE FUNCTION public.elemental__island_evidence(p_edition text)
RETURNS TABLE (team_id uuid, slot integer, element text, project_name text, status text, counted integer, lit boolean, badges text[], boxes integer, testers integer)
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT t.id, t.slot, t.element, t.project_name, t.status,
    public.elemental__boxes_filled(t.evidence_boxes),
    t.lit_at IS NOT NULL,
    coalesce((SELECT array_agg(DISTINCT b.kind ORDER BY b.kind) FROM public.elemental_badges b WHERE b.team_id = t.id), '{}'::text[]),
    t.evidence_boxes::integer,
    (SELECT count(*)::integer FROM public.elemental_tester_entries e
     WHERE e.team_id = t.id AND e.counted AND e.removed_at IS NULL)
  FROM public.elemental_teams t
  WHERE t.edition = p_edition AND public.elemental__is_live(t.status)
  ORDER BY t.slot;
$$;

REVOKE ALL ON FUNCTION public.elemental__island_evidence(text) FROM PUBLIC, anon, authenticated, service_role, elemental_bot;

/** The island rows: live teams only, no Discord ids. counted = filled board columns (0..7). */
CREATE OR REPLACE FUNCTION public.elemental__island(p_edition text)
RETURNS TABLE (team_id uuid, slot integer, element text, project_name text, status text, counted integer, lit boolean, badges text[])
LANGUAGE sql
SET search_path = public, pg_temp
AS $$
  SELECT i.team_id, i.slot, i.element, i.project_name, i.status, i.counted, i.lit, i.badges
  FROM public.elemental__island_evidence(p_edition) AS i;
$$;

/** The public island plus each plot's evidence bitmask (bit i = EVIDENCE_ZONES[i]). No ids of people. */
CREATE OR REPLACE FUNCTION public.elemental_island_public_evidence(p_edition text)
RETURNS TABLE (slot integer, element text, project_name text, counted integer, lit boolean, badges text[], boxes integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT i.slot, i.element, i.project_name, i.counted, i.lit, i.badges, i.boxes
  FROM public.elemental__island_evidence(p_edition) AS i;
$$;

REVOKE ALL ON FUNCTION public.elemental_island_public_evidence(text) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_island_public_evidence(text) TO service_role;

/** The bot's island state plus the evidence bitmask and counted /tester entries per team. No Discord ids. */
CREATE OR REPLACE FUNCTION public.elemental_bot_island_evidence(p_edition text)
RETURNS TABLE (team_id uuid, slot integer, element text, project_name text, status text, counted integer, lit boolean, badges text[], boxes integer, testers integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT * FROM public.elemental__island_evidence(p_edition);
$$;

REVOKE ALL ON FUNCTION public.elemental_bot_island_evidence(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_island_evidence(text) TO elemental_bot;

-- ---------------------------------------------------------------------------
-- Nightly totals: levels from the boards, tester numbers unchanged.
-- ---------------------------------------------------------------------------

/**
 * The nightly numbers for a Bangkok day (default today), live teams only:
 *   helped        counted tester entries made before the day ended
 *   helped_today  counted tester entries made that day
 *   checked_in    live teams with a /checkin, a tester entry, a finished lesson or a board edit that day
 *   top_element   the element with the most counted entries that day (ties: fixed order; NULL when none)
 *   levels        {element: filled board columns of its live teams, now}
 *   deltas        {element: counted entries that day}
 *   teams         {element: live teams}
 * levels is the island's growth (the boards as the bot last read them, so it
 * is "now", not "at the end of p_day"); everything else counts tester
 * conversations, exactly as before.
 */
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
  v_helped integer := 0;
  v_helped_today integer := 0;
  v_checked integer;
  r record;
BEGIN
  FOR r IN
    WITH els AS (
      SELECT e AS element, o FROM unnest(public.elemental__elements()) WITH ORDINALITY AS u(e, o)
    ), live AS (
      SELECT t.id, t.element, public.elemental__boxes_filled(t.evidence_boxes) AS filled FROM public.elemental_teams t
      WHERE t.edition = v_edition.key AND public.elemental__is_live(t.status)
    ), entries AS (
      SELECT l.element, e.created_at FROM public.elemental_tester_entries e
      JOIN live l ON l.id = e.team_id
      WHERE e.counted AND e.removed_at IS NULL AND e.created_at < v_end
    )
    SELECT els.element, els.o,
      (SELECT coalesce(sum(l.filled), 0) FROM live l WHERE l.element = els.element)::integer AS level,
      (SELECT count(*) FROM entries x WHERE x.element = els.element)::integer AS helped,
      (SELECT count(*) FROM entries x WHERE x.element = els.element AND x.created_at >= v_start)::integer AS delta,
      (SELECT count(*) FROM live l WHERE l.element = els.element)::integer AS teams
    FROM els ORDER BY els.o
  LOOP
    v_levels := v_levels || jsonb_build_object(r.element, r.level);
    v_deltas := v_deltas || jsonb_build_object(r.element, r.delta);
    v_teams := v_teams || jsonb_build_object(r.element, r.teams);
    v_helped := v_helped + r.helped;
    v_helped_today := v_helped_today + r.delta;
  END LOOP;

  SELECT e INTO v_top
  FROM unnest(public.elemental__elements()) WITH ORDINALITY AS u(e, o)
  WHERE (v_deltas ->> e)::integer > 0
  ORDER BY (v_deltas ->> e)::integer DESC, o
  LIMIT 1;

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
