-- SHIFT High Island: P'Seed's encounter, a free gacha earned by time together in voice.
--
-- Founder decision, 2026-11-30: "encourage that! gift them, gacha encounter in
-- the discord, for like cosmetics in the island!", then "put fun animation like
-- in gacha games". Time together in Discord voice (20261130150000) now also
-- earns encounters: P'Seed (the island's host) finds a chest while the team
-- works, and opening it gives the TEAM one tree look. This is the second
-- exception to "no random prizes" in components/shift/island/AGENTS.md (the
-- first is the evening guest's drop, 20261118150000). The earlier decision "no
-- coins" stands: no currency, nothing to buy, nothing lost for skipping, no
-- streak, no leaderboard of who rolled what.
--
-- Earning: every 30 minutes (shift_quest__encounter_block_seconds) a student
-- spends in a voice channel with someone (shift_quest_voice_days.seconds, the
-- together tracker's total) earns one encounter, at most 2 per student per
-- Bangkok day (shift_quest__encounter_daily_cap), only inside an active
-- season, only for island students (onboarded, not erased, no staff role) on
-- a team (a current project). Staff and mentors never earn one. The bot asks
-- shift_quest_encounter_grant() after its flushes; each (member, day, n) is
-- granted once ever, so a retry or a second bot never grants twice, and the
-- answer lists only the encounters this call created (the bot pings exactly
-- those students, in the text chat of the voice channel they sit in).
--
-- Opening: shift_quest_encounter_open(actor) (the bot's เปิด button and the
-- island's chest) opens the caller's oldest waiting encounter, atomically, in
-- the database, never on a client:
--   1. a rarity by the fixed odds (shift_quest__encounter_odds: common 70,
--      rare 25, very rare 5, in percent; the one place they live, mirrored in
--      lib/shift-island/encounter.ts ENCOUNTER_ODDS with a test);
--   2. one item of that rarity the team neither owns nor waits on in an
--      unpicked gift, at random (shift_quest__encounter_pool); when that
--      rarity has none left, the next more common one, then the rarer ones;
--   3. a one-option tree gift for the team, source 'encounter:<day>:<k>' (k:
--      the team's k-th encounter gift from that day), member the opener; the
--      existing pick (shift_quest_tree_pick) puts it on the tree.
--   When the team owns every look the encounter gives, nothing is opened: the
--   encounter keeps waiting ("P'Seed เก็บไว้ให้ครั้งหน้า", state 'kept'),
--   never a loss.
--
-- Prize pool: shift_quest_tree_items.rarity (new, nullable: null is never in
-- the pool). The 18 non-default common-catalog looks get a rarity, and P'Seed
-- brings 9 new colour looks of its own (guest 'pseed', sort 33 to 41: only an
-- encounter gives them, never a round, quest or campfire gift, since
-- shift_quest__gift_create offers no guest look). The evening guests' looks
-- (20261118150000) stay theirs: no rarity, never in the pool.
--   common    (14) leaf:autumn leaf:mint leaf:sky bark:birch bark:ebony
--                  bark:cedar bark:ash bloom:sakura bloom:lantern bloom:frost
--                  bloom:peach, and P'Seed's leaf:sprout bark:teak bloom:marigold
--   rare       (9) shape:maple shape:heart shape:pine shape:willow leaf:gold
--                  leaf:dusk, and P'Seed's leaf:jade bark:rosewood bloom:lotus
--   very rare  (4) shape:star, and P'Seed's leaf:flame bark:gilded bloom:spark
-- Names and colours live in lib/shift-island/tree-style.ts TREE_ITEMS.
--
-- What is stored, and for how long:
--   * shift_quest_encounters(id, member_id, day, n, created_at, opened_at,
--     project_id, item, rarity, gift_id): one row per earned encounter. No
--     channel, no co-worker, no time in voice. Rows older than 180 days are
--     deleted on every grant. A deleted member's rows go with them.
--
-- What students see: shift_quest_encounters(actor) (the website's): the odds,
-- how many of the caller's own encounters wait, whether the team's pool is
-- empty, and the team's unopened chests (its unpicked encounter gifts: {gift,
-- item, rarity}). Never who opened a chest, never another team, never a count
-- of anyone else's encounters. Staff read none.
--
-- Grants: shift_quest_encounter_grant() is the bot's only;
-- shift_quest_encounter_open(text) the bot's and the website's;
-- shift_quest_encounters(text) the website's only; every helper nobody's.
-- Mirrored in supabase/tests/shift_quests/run-local.sh (web_only and
-- web_allow), db_rules.ts, web_board.ts, web_canvas.ts, encounter.ts and
-- docs/runbooks/shift-high-island-checks.sql.
--
-- Prod-first apply: additive and idempotent (ADD COLUMN / CREATE TABLE /
-- INDEX IF NOT EXISTS, ON CONFLICT DO NOTHING, UPDATE only where different,
-- CREATE OR REPLACE, grants re-asserted). Needs 20261130150000 applied first.
-- shift_quest_schema_version() is not changed: the bot and the website treat
-- SQLSTATE 42883 as "not yet".

-- ---------------------------------------------------------------------------
-- The prize pool: rarity on the catalog, and P'Seed's own looks
-- ---------------------------------------------------------------------------

-- An item's rarity in the encounter; null: the encounter never gives it.
ALTER TABLE public.shift_quest_tree_items ADD COLUMN IF NOT EXISTS rarity text NULL
  CHECK (rarity IS NULL OR rarity IN ('common', 'rare', 'very_rare'));

-- P'Seed's 9 colour looks, after the evening guests' (sort 23 to 32), in
-- TREE_ITEMS order. Ids never change.
INSERT INTO public.shift_quest_tree_items (id, slot, is_default, sort, guest)
VALUES
  ('leaf:sprout', 'leaf', false, 33, 'pseed'),
  ('bark:teak', 'bark', false, 34, 'pseed'),
  ('bloom:marigold', 'bloom', false, 35, 'pseed'),
  ('leaf:jade', 'leaf', false, 36, 'pseed'),
  ('bark:rosewood', 'bark', false, 37, 'pseed'),
  ('bloom:lotus', 'bloom', false, 38, 'pseed'),
  ('leaf:flame', 'leaf', false, 39, 'pseed'),
  ('bark:gilded', 'bark', false, 40, 'pseed'),
  ('bloom:spark', 'bloom', false, 41, 'pseed')
ON CONFLICT (id) DO NOTHING;

UPDATE public.shift_quest_tree_items i
SET rarity = r.rarity
FROM (VALUES
  ('leaf:autumn', 'common'), ('leaf:mint', 'common'), ('leaf:sky', 'common'),
  ('bark:birch', 'common'), ('bark:ebony', 'common'), ('bark:cedar', 'common'), ('bark:ash', 'common'),
  ('bloom:sakura', 'common'), ('bloom:lantern', 'common'), ('bloom:frost', 'common'), ('bloom:peach', 'common'),
  ('leaf:sprout', 'common'), ('bark:teak', 'common'), ('bloom:marigold', 'common'),
  ('shape:maple', 'rare'), ('shape:heart', 'rare'), ('shape:pine', 'rare'), ('shape:willow', 'rare'),
  ('leaf:gold', 'rare'), ('leaf:dusk', 'rare'),
  ('leaf:jade', 'rare'), ('bark:rosewood', 'rare'), ('bloom:lotus', 'rare'),
  ('shape:star', 'very_rare'),
  ('leaf:flame', 'very_rare'), ('bark:gilded', 'very_rare'), ('bloom:spark', 'very_rare')
) AS r (id, rarity)
WHERE i.id = r.id AND i.rarity IS DISTINCT FROM r.rarity;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.shift_quest_encounters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.shift_quest_members(id) ON DELETE CASCADE,
  -- The Bangkok day of the time together that earned it.
  day date NOT NULL,
  -- The 30-minute block of that day: 1 or 2 (the daily cap).
  n smallint NOT NULL CHECK (n BETWEEN 1 AND 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Set once, when opened: the team it went to, the item and rarity rolled, the gift made.
  opened_at timestamptz NULL,
  project_id uuid NULL REFERENCES public.shift_quest_projects(id) ON DELETE SET NULL,
  item text NULL REFERENCES public.shift_quest_tree_items(id),
  rarity text NULL CHECK (rarity IS NULL OR rarity IN ('common', 'rare', 'very_rare')),
  gift_id uuid NULL REFERENCES public.shift_quest_tree_gifts(id) ON DELETE SET NULL,
  UNIQUE (member_id, day, n),
  CONSTRAINT shift_quest_encounters_opened CHECK ((opened_at IS NULL) = (item IS NULL) AND (item IS NULL) = (rarity IS NULL))
);

-- The caller's waiting encounters, oldest first.
CREATE INDEX IF NOT EXISTS shift_quest_encounters_waiting
  ON public.shift_quest_encounters (member_id, day, n) WHERE opened_at IS NULL;
-- A chest's rarity, from its gift.
CREATE INDEX IF NOT EXISTS shift_quest_encounters_gift
  ON public.shift_quest_encounters (gift_id) WHERE gift_id IS NOT NULL;
-- Retention.
CREATE INDEX IF NOT EXISTS shift_quest_encounters_day
  ON public.shift_quest_encounters (day);

COMMENT ON TABLE public.shift_quest_encounters IS
  'SHIFT Island P''Seed encounters: one row per encounter a student earned with 30 minutes together in voice (at most 2 a Bangkok day), and what opening it gave the team. No channel, time or co-worker. Kept 180 days.';

ALTER TABLE public.shift_quest_encounters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shift_quest_encounters FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.shift_quest_encounters TO service_role;

-- ---------------------------------------------------------------------------
-- Helpers (double underscore: no login runs them)
-- ---------------------------------------------------------------------------

/**
 * The encounter's odds, in percent, by rarity. The one place they live:
 * lib/shift-island/encounter.ts ENCOUNTER_ODDS mirrors this line and a test
 * reads it from this file. They must add up to 100.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__encounter_odds()
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT '{"common": 70, "rare": 25, "very_rare": 5}'::jsonb;
$$;

/** Seconds together that earn one encounter: 30 minutes. */
CREATE OR REPLACE FUNCTION public.shift_quest__encounter_block_seconds()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 1800;
$$;

/** Encounters a student can earn in one Bangkok day: 2. */
CREATE OR REPLACE FUNCTION public.shift_quest__encounter_daily_cap()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 2;
$$;

/**
 * The rarity a roll in [0, 1) lands on, by the odds: below common is common,
 * below common + rare is rare, the rest very rare.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__encounter_rarity(p_roll double precision)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_roll * 100 < (o ->> 'common')::numeric THEN 'common'
    WHEN p_roll * 100 < (o ->> 'common')::numeric + (o ->> 'rare')::numeric THEN 'rare'
    ELSE 'very_rare'
  END
  FROM (SELECT public.shift_quest__encounter_odds() AS o) x;
$$;

/**
 * The looks the encounter can still give a project: a rarity, not a default,
 * the common catalog or P'Seed's own (never an evening guest's), not owned,
 * and not offered by one of the project's waiting (unpicked) gifts.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__encounter_pool(p_project uuid)
RETURNS TABLE (id text, rarity text, sort integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT i.id, i.rarity, i.sort
  FROM public.shift_quest_tree_items i
  WHERE i.rarity IS NOT NULL AND NOT i.is_default
    AND (i.guest IS NULL OR i.guest = 'pseed')
    AND NOT (i.id = ANY (COALESCE(
      (SELECT s.owned FROM public.shift_quest_tree_style s WHERE s.project_id = p_project), '{}'::text[])))
    AND NOT EXISTS (
      SELECT 1 FROM public.shift_quest_tree_gifts g
      WHERE g.project_id = p_project AND g.picked IS NULL AND i.id = ANY (g.options)
    );
$$;

/**
 * One pick for a project from two rolls in [0, 1): the rarity of p_roll
 * (shift_quest__encounter_rarity); when the pool has none of it, the next
 * more common rarity, then the rarer ones (very rare: rare, common; rare:
 * common, very rare; common: rare, very rare). Within the rarity, the item at
 * p_pick of its items in catalog order (uniform). {item, rarity}, or null when
 * the pool is empty. Deterministic, so the tests can pass the rolls.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__encounter_pick(p_project uuid, p_roll double precision, p_pick double precision)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_want text := public.shift_quest__encounter_rarity(LEAST(GREATEST(COALESCE(p_roll, 0), 0), 0.999999999));
  v_tier text;
  v_items text[];
  v_n integer;
BEGIN
  FOREACH v_tier IN ARRAY CASE v_want
    WHEN 'very_rare' THEN ARRAY['very_rare', 'rare', 'common']
    WHEN 'rare' THEN ARRAY['rare', 'common', 'very_rare']
    ELSE ARRAY['common', 'rare', 'very_rare']
  END LOOP
    v_items := ARRAY(SELECT p.id FROM public.shift_quest__encounter_pool(p_project) p WHERE p.rarity = v_tier ORDER BY p.sort);
    v_n := cardinality(v_items);
    IF v_n > 0 THEN
      RETURN jsonb_build_object(
        'item', v_items[1 + LEAST(GREATEST(floor(COALESCE(p_pick, 0) * v_n)::integer, 0), v_n - 1)],
        'rarity', v_tier
      );
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

/**
 * Grants at p_now. For the active season's day rows of today and yesterday
 * (Bangkok; a flush just after midnight still adds to yesterday): every island
 * student (onboarded, not erased, no role, a Discord link) on a team (a
 * current project) gets encounter n for each n from 1 to
 * least(seconds / 1800, 2), once ever per (member, day, n). Deletes
 * encounters older than 180 days. Returns {encounters: [{id, user, day, n}]
 * (only those this call created; user is the Discord id, for the ping),
 * news_channel_id, coworking_channel_id} (the bot's fallbacks when it cannot
 * post in the student's own voice channel).
 */
CREATE OR REPLACE FUNCTION public.shift_quest__encounter_grant(p_now timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_season public.shift_quest_seasons := public.shift_quest__active_season();
  v_settings public.shift_quest_settings := public.shift_quest__settings();
  v_today date := (p_now AT TIME ZONE 'Asia/Bangkok')::date;
  v_new jsonb := '[]'::jsonb;
BEGIN
  IF p_now IS NULL THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  DELETE FROM public.shift_quest_encounters WHERE day < v_today - 180;
  IF v_season.id IS NOT NULL THEN
    WITH eligible AS (
      SELECT v.member_id, v.day,
             LEAST(v.seconds / public.shift_quest__encounter_block_seconds(), public.shift_quest__encounter_daily_cap()) AS earned
      FROM public.shift_quest_voice_days v
      JOIN public.shift_quest_members m ON m.id = v.member_id
      WHERE v.day BETWEEN GREATEST(v_today - 1, v_season.starts_on) AND LEAST(v_today, v_season.ends_on)
        AND v.seconds >= public.shift_quest__encounter_block_seconds()
        AND m.erased_at IS NULL AND m.onboarded_at IS NOT NULL AND cardinality(m.roles) = 0
        AND m.discord_user_id IS NOT NULL
        AND public.shift_quest__current_project(m) IS NOT NULL
    ), fresh AS (
      INSERT INTO public.shift_quest_encounters (member_id, day, n)
      SELECT e.member_id, e.day, g.n::smallint
      FROM eligible e CROSS JOIN LATERAL generate_series(1, e.earned) AS g (n)
      ON CONFLICT (member_id, day, n) DO NOTHING
      RETURNING id, member_id, day, n
    )
    SELECT COALESCE(jsonb_agg(
             jsonb_build_object('id', f.id, 'user', m.discord_user_id, 'day', to_char(f.day, 'YYYY-MM-DD'), 'n', f.n)
             ORDER BY f.day, m.discord_user_id, f.n), '[]'::jsonb)
    INTO v_new
    FROM fresh f JOIN public.shift_quest_members m ON m.id = f.member_id;
  END IF;
  RETURN jsonb_build_object(
    'encounters', v_new,
    'news_channel_id', v_settings.news_channel_id,
    'coworking_channel_id', v_settings.coworking_channel_id
  );
END;
$$;

/** The member's encounters still waiting to be opened. */
CREATE OR REPLACE FUNCTION public.shift_quest__encounter_waiting(p_member uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer FROM public.shift_quest_encounters e
  WHERE e.member_id = p_member AND e.opened_at IS NULL;
$$;

/**
 * Opens the member's oldest waiting encounter with the two rolls
 * (shift_quest__encounter_pick), atomically: the member's encounters take
 * turns (an advisory lock), and the team's gift decisions take the same lock
 * as shift_quest__gift_create, so two teammates opening at once never get the
 * same look. Answers {state, left} (left: the member's encounters still
 * waiting afterwards) and:
 *   'staff'   a member with a role (staff never earn encounters)
 *   'none'    nothing waits
 *   'noplot'  the member has no current project; the encounter keeps waiting
 *   'kept'    the team owns every look the encounter gives; it keeps waiting
 *   'opened'  {item, rarity, gift: {id, options: [item]}}: a one-option gift
 *             for the team, source 'encounter:<day>:<k>', member the opener
 */
CREATE OR REPLACE FUNCTION public.shift_quest__encounter_open(p_member uuid, p_roll double precision, p_pick double precision)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members;
  v_enc public.shift_quest_encounters;
  v_project uuid;
  v_pick jsonb;
  v_k integer;
  v_gift uuid;
  v_item text;
BEGIN
  SELECT * INTO v_member FROM public.shift_quest_members WHERE id = p_member;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('state', 'none', 'left', 0);
  END IF;
  IF cardinality(v_member.roles) > 0 THEN
    RETURN jsonb_build_object('state', 'staff', 'left', 0);
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('shift_quest_encounter:' || p_member));
  SELECT * INTO v_enc FROM public.shift_quest_encounters
  WHERE member_id = p_member AND opened_at IS NULL
  ORDER BY day, n
  LIMIT 1
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('state', 'none', 'left', 0);
  END IF;
  v_project := public.shift_quest__current_project(v_member);
  IF v_project IS NULL THEN
    RETURN jsonb_build_object('state', 'noplot', 'left', public.shift_quest__encounter_waiting(p_member));
  END IF;

  -- The same lock as shift_quest__gift_create: gift decisions of one team take turns.
  PERFORM pg_advisory_xact_lock(hashtext('shift_quest_tree_gift_project:' || v_project));
  v_pick := public.shift_quest__encounter_pick(v_project, p_roll, p_pick);
  IF v_pick IS NULL THEN
    RETURN jsonb_build_object('state', 'kept', 'left', public.shift_quest__encounter_waiting(p_member));
  END IF;
  v_item := v_pick ->> 'item';

  SELECT COALESCE(max(NULLIF(split_part(g.source, ':', 3), '')::integer), 0) + 1 INTO v_k
  FROM public.shift_quest_tree_gifts g
  WHERE g.project_id = v_project AND g.source LIKE 'encounter:' || v_enc.day::text || ':%'
    AND split_part(g.source, ':', 3) ~ '^[0-9]{1,6}$';
  INSERT INTO public.shift_quest_tree_gifts (project_id, member_id, source, options)
  VALUES (v_project, p_member, 'encounter:' || v_enc.day::text || ':' || v_k, ARRAY[v_item])
  RETURNING id INTO v_gift;

  UPDATE public.shift_quest_encounters
  SET opened_at = now(), project_id = v_project, item = v_item, rarity = v_pick ->> 'rarity', gift_id = v_gift
  WHERE id = v_enc.id;

  PERFORM public.shift_quest__audit(p_member, 'encounter_open', 'tree_gift', v_gift);
  RETURN jsonb_build_object(
    'state', 'opened',
    'item', v_item,
    'rarity', v_pick ->> 'rarity',
    'gift', jsonb_build_object('id', v_gift, 'options', jsonb_build_array(v_item)),
    'left', public.shift_quest__encounter_waiting(p_member)
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- The bot's and the website's
-- ---------------------------------------------------------------------------

/** The bot's grant after a flush (shift_quest__encounter_grant at now()). */
CREATE OR REPLACE FUNCTION public.shift_quest_encounter_grant()
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.shift_quest__encounter_grant(now());
END;
$$;

/**
 * Opens the caller's oldest waiting encounter (shift_quest__encounter_open
 * with random() rolls, in the database). The bot's เปิด button and the
 * island's chest. Refuses 'sq:not_started' for an unknown caller or one who
 * has not finished /start.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_encounter_open(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
BEGIN
  IF v_member.id IS NULL OR (v_member.onboarded_at IS NULL AND cardinality(v_member.roles) = 0) THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  RETURN public.shift_quest__encounter_open(v_member.id, random(), random());
END;
$$;

/**
 * The island's read: {odds, mine, kept, chests}. odds: the percentages; mine:
 * the caller's own encounters waiting; kept: true when the team owns every
 * look the encounter gives (a waiting encounter stays with P'Seed); chests:
 * the team's unpicked encounter gifts, oldest first, [{gift, item, rarity}],
 * only those whose look the team does not own by now. Never who opened one.
 * Same gate as shift_quest_together: 'sq:not_started' for an unknown caller or
 * one who has not finished /start and holds no role. Staff read none.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_encounters(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
  v_project uuid;
  v_owned text[];
BEGIN
  IF v_member.onboarded_at IS NULL AND cardinality(v_member.roles) = 0 THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  IF cardinality(v_member.roles) > 0 THEN
    RETURN jsonb_build_object('odds', public.shift_quest__encounter_odds(), 'mine', 0, 'kept', false, 'chests', '[]'::jsonb);
  END IF;
  v_project := public.shift_quest__current_project(v_member);
  v_owned := COALESCE((SELECT s.owned FROM public.shift_quest_tree_style s WHERE s.project_id = v_project), '{}'::text[]);
  RETURN jsonb_build_object(
    'odds', public.shift_quest__encounter_odds(),
    'mine', public.shift_quest__encounter_waiting(v_member.id),
    'kept', v_project IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.shift_quest__encounter_pool(v_project)),
    'chests', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('gift', g.id, 'item', g.options[1], 'rarity', COALESCE(e.rarity, i.rarity, 'common'))
                       ORDER BY g.created_at, g.id)
      FROM public.shift_quest_tree_gifts g
      LEFT JOIN public.shift_quest_encounters e ON e.gift_id = g.id
      LEFT JOIN public.shift_quest_tree_items i ON i.id = g.options[1]
      WHERE v_project IS NOT NULL AND g.project_id = v_project AND g.picked IS NULL
        AND g.source LIKE 'encounter:%' AND NOT (g.options[1] = ANY (v_owned))
    ), '[]'::jsonb)
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Privileges, per function (no grant loop here)
-- ---------------------------------------------------------------------------

REVOKE ALL ON FUNCTION
  public.shift_quest__encounter_odds(),
  public.shift_quest__encounter_block_seconds(),
  public.shift_quest__encounter_daily_cap(),
  public.shift_quest__encounter_rarity(double precision),
  public.shift_quest__encounter_pool(uuid),
  public.shift_quest__encounter_pick(uuid, double precision, double precision),
  public.shift_quest__encounter_grant(timestamptz),
  public.shift_quest__encounter_waiting(uuid),
  public.shift_quest__encounter_open(uuid, double precision, double precision)
FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;

-- The bot's only: the grant.
REVOKE ALL ON FUNCTION public.shift_quest_encounter_grant() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shift_quest_encounter_grant() TO service_role, shift_quest_bot;

-- The bot's and the website's: the open.
REVOKE ALL ON FUNCTION public.shift_quest_encounter_open(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shift_quest_encounter_open(text) TO service_role, shift_quest_bot;

-- The website's only: the read.
REVOKE ALL ON FUNCTION public.shift_quest_encounters(text) FROM PUBLIC, anon, authenticated, shift_quest_bot;
GRANT EXECUTE ON FUNCTION public.shift_quest_encounters(text) TO service_role;

-- Skipped where the web role does not exist (it is made by 20261111090900_shift_quests_board).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shift_quest_web') THEN
    REVOKE ALL ON FUNCTION
      public.shift_quest__encounter_odds(),
      public.shift_quest__encounter_block_seconds(),
      public.shift_quest__encounter_daily_cap(),
      public.shift_quest__encounter_rarity(double precision),
      public.shift_quest__encounter_pool(uuid),
      public.shift_quest__encounter_pick(uuid, double precision, double precision),
      public.shift_quest__encounter_grant(timestamptz),
      public.shift_quest__encounter_waiting(uuid),
      public.shift_quest__encounter_open(uuid, double precision, double precision),
      public.shift_quest_encounter_grant()
    FROM shift_quest_web;
    GRANT EXECUTE ON FUNCTION public.shift_quest_encounter_open(text) TO shift_quest_web;
    GRANT EXECUTE ON FUNCTION public.shift_quest_encounters(text) TO shift_quest_web;
  END IF;
END;
$$;
