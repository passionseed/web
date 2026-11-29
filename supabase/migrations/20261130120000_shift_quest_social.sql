-- SHIFT High Island: people come back to people (code name social).
--
-- Season 1 (14 to 29 Nov 2026) went quiet for two reasons this file
-- answers: nothing pulled a student back (no reminder was ever sent: the
-- daily reminder was opt-in and nobody opted in), and nobody answered (no
-- member held the reviewer role, review_needed cards mentioned nobody and
-- were posted once, and most submissions waited eleven days). Founder
-- decision 2026-11-29 ("A"): a DAILY DM that states facts only, on by
-- default, with a one-tap way off on the island and in Discord /settings.
--
-- Safeguarding section 4 (docs/project/PROJECTSEED-SAFEGUARDING.md:274-288):
-- the bot may DM, broadcast only. The daily DM asks nothing, carries no
-- adult's words, no name, no personal day count and no "you missed" or
-- streak wording: island-level facts only, and one Link button to the
-- island. The bot owns the words (bot/src/quests/copy.ts DAILY_DM); this
-- file only decides who gets one, when, and which numbers ride along.
--
-- This file adds:
--
--   1. The daily fact DM (outbox kind 'daily').
--      * shift_quest_members.daily_dm (null: never chose, which is ON;
--        false: off; true: on) and daily_dm_at (when they chose). It extends
--        the member's reminder preferences: the old opt-in weekly reminder
--        (kind 'reminder', reminders_opt_in) stays as it was.
--      * shift_quest_settings.daily_hour (the Bangkok hour, 19, 9 to 20).
--        The switch is the existing reminders_enabled (/admin feature
--        reminders), already on in production: turning it off stops every
--        daily DM, queued ones included (checked again at send time).
--      * shift_quest_enqueue_daily(now) (the bot's, every minute): at
--        daily_hour Bangkok, inside an active season that covers today and
--        while reminders_enabled, queues one 'daily' DM per student
--        (onboarded, not erased, no role, consent on file when required,
--        daily_dm not false) who has not been active today and got no
--        come-back DM today. Dedupe 'daily:<member>:<YYYY-MM-DD>': at most
--        one a Bangkok day, ever. Params are numbers and one flag only:
--        lanterns {lit, target} when the island counts lanterns, else
--        active (students active today, island-wide); gift (true only when
--        an unpicked gift waits at the student's team tree); team (how many
--        teammates wrote a journal note today, only when more than 0).
--      * shift_quest_outbox_claim: 'daily' is sent only while
--        shift_quest__daily_due holds (the same rules, the same day, 09:00
--        to 21:59, still not active today); else it is dropped
--        ('opted_out'), as every DM that fails its check.
--      * shift_quest_daily_state(actor) and shift_quest_daily_set(actor, on)
--        (the bot's and the website's): {enabled, dm, hour}. Staff are
--        'sq:not_allowed' on set and read dm null. Off also drops a daily
--        DM still waiting to go. Audited daily_dm_on or daily_dm_off.
--   2. Reviewer alerts.
--      * shift_quest_settings.reviewer_role_id (a Discord role to ping in the
--        staff channel), set with /admin reviewer-role or
--        shift_quest_admin_set(actor, 'reviewer_role', role id or ''), and
--        review_overdue_hour (09, 6 to 12).
--      * shift_quest_reviewer_pings() (the bot's, read at send time):
--        {role_id, user_ids}: the role, and the Discord ids of members with
--        the reviewer role (admins when there is none), at most 10. Staff
--        only, never a student.
--      * shift_quest_enqueue_review_overdue(now) (the bot's, every minute):
--        at review_overdue_hour Bangkok, one staff post a day
--        ('review_overdue:<YYYY-MM-DD>') listing every submission still
--        pending after 24 hours: {total, items: [{submission_id, title,
--        days}]} (the 10 oldest). No student name or id. It comes back every
--        day until each one is reviewed.
--   3. "A mentor saw your work".
--      * shift_quest_submissions.seen_at and seen_by.
--      * shift_quest_review_seen(actor, submission) (the website's): the
--        first time a reviewer or admin who is not conflicted opens a pending
--        submission's web review page, records seen_at and gives the
--        submitter a notice 'review_seen' {title} (and the update DM when it
--        is on, shift_quest__notify). Never a name. Returns whether it
--        marked.
--   4. The peer check up front.
--      * A trigger on shift_quest_peer_checks: when a check lands, the
--        submitter gets a notice 'peer_checked' {title}, at most one per
--        submission a Bangkok day (and the update DM when it is on). Never
--        the peer's name or line: those stay on the island
--        (shift_quest_peer_list, as before).
--      * shift_quest_social(actor) (the website's): {seen: [instance ids of
--        the caller's own pending submissions a mentor opened], checks:
--        [{instance_id, count}] (visible peer checks on them), checked_today
--        (how many landed today), peer_waiting (works the caller may check
--        now, as shift_quest_peer_queue, 20 at most; 0 for staff), daily
--        (the daily DM state, null for staff)}.
--      The peer check's own rules are untouched: anonymous to the peer, a
--      peer is never the submitter's teammate (shift_quest__conflicted),
--      10 checks a Bangkok day, mentors can hide a check.
--   5. Two hooks the data lane may replace (same signatures): created here
--      only when missing, so a file that already defines them wins.
--      * shift_quest__visited_on(member, day) boolean: the member opened the
--        island that Bangkok day. Here: false (writes still count).
--      * shift_quest__lanterns(day) jsonb {lit, target} or null. Here: null
--        (the DM then says how many students were active today).
--   6. shift_quest_admin_set (20261120120000's body plus 'reviewer_role')
--      and shift_quest_admin_status (20261121090000's body plus
--      reviewer_role_id, daily_hour and review_overdue_hour).
--
-- shift_quest_schema_version() is not changed (other files this week may
-- move it): the bot and the website detect these functions by calling them
-- and treat SQLSTATE 42883 (undefined function) as "not yet".
--
-- Grants are per function, with no grant loop: the enqueues and the pings
-- are the bot's, the state and the choice are the bot's and the website's,
-- the seen mark and the social read are the website's only, every helper
-- (shift_quest__daily_*, __social_*, __peer_landed, the two hooks) is
-- nobody's. Mirrored in supabase/tests/shift_quests/run-local.sh
-- (check_privileges), docs/runbooks/shift-high-island-checks.sql and
-- supabase/tests/shift_quests/social.ts.
--
-- Prod-first apply: additive and idempotent (ADD COLUMN IF NOT EXISTS,
-- CREATE INDEX IF NOT EXISTS, CREATE OR REPLACE with unchanged signatures
-- for replaced functions, DROP TRIGGER IF EXISTS before CREATE TRIGGER).
-- No existing CHECK is touched: the outbox's kind CHECK already takes
-- 'daily' and 'review_overdue'. Never references the whiteboard tables or
-- auth.users.

-- ---------------------------------------------------------------------------
-- Columns and indexes
-- ---------------------------------------------------------------------------

-- The daily fact DM: null (never chose: on), false (off), true (on), and when they chose.
ALTER TABLE public.shift_quest_members ADD COLUMN IF NOT EXISTS daily_dm boolean NULL;
ALTER TABLE public.shift_quest_members ADD COLUMN IF NOT EXISTS daily_dm_at timestamptz NULL;

ALTER TABLE public.shift_quest_settings
  ADD COLUMN IF NOT EXISTS daily_hour smallint NOT NULL DEFAULT 19 CHECK (daily_hour BETWEEN 9 AND 20);
ALTER TABLE public.shift_quest_settings ADD COLUMN IF NOT EXISTS reviewer_role_id text NULL
  CHECK (reviewer_role_id IS NULL OR reviewer_role_id ~ '^[0-9]{5,25}$');
ALTER TABLE public.shift_quest_settings
  ADD COLUMN IF NOT EXISTS review_overdue_hour smallint NOT NULL DEFAULT 9 CHECK (review_overdue_hour BETWEEN 6 AND 12);

-- The first time a mentor opened the submission's review page, and who (a staff member id, never shown).
ALTER TABLE public.shift_quest_submissions ADD COLUMN IF NOT EXISTS seen_at timestamptz NULL;
ALTER TABLE public.shift_quest_submissions ADD COLUMN IF NOT EXISTS seen_by uuid NULL
  REFERENCES public.shift_quest_members(id);

-- The claim and the enqueue read a member's DMs of the day.
CREATE INDEX IF NOT EXISTS shift_quest_outbox_daily
  ON public.shift_quest_outbox (member_id, created_at) WHERE kind = 'daily';

-- The overdue post reads pending submissions by age.
CREATE INDEX IF NOT EXISTS shift_quest_submissions_pending_age
  ON public.shift_quest_submissions (created_at) WHERE status = 'pending';

-- ---------------------------------------------------------------------------
-- Hooks the data lane may replace (created only when missing)
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF to_regprocedure('public.shift_quest__visited_on(uuid,date)') IS NULL THEN
    EXECUTE $f$
      CREATE FUNCTION public.shift_quest__visited_on(p_member uuid, p_day date)
      RETURNS boolean
      LANGUAGE sql
      STABLE
      SECURITY DEFINER
      SET search_path = public
      AS 'SELECT false'
    $f$;
    EXECUTE 'COMMENT ON FUNCTION public.shift_quest__visited_on(uuid, date) IS '
      || quote_literal('Hook (20261130120000): true when the member opened the island on that Bangkok day. A visit log may replace it.');
  END IF;
  IF to_regprocedure('public.shift_quest__lanterns(date)') IS NULL THEN
    EXECUTE $f$
      CREATE FUNCTION public.shift_quest__lanterns(p_day date)
      RETURNS jsonb
      LANGUAGE sql
      STABLE
      SECURITY DEFINER
      SET search_path = public
      AS 'SELECT NULL::jsonb'
    $f$;
    EXECUTE 'COMMENT ON FUNCTION public.shift_quest__lanterns(date) IS '
      || quote_literal('Hook (20261130120000): the island lanterns {lit, target} on that Bangkok day, or null.');
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- Helpers (double underscore: no login runs them)
-- ---------------------------------------------------------------------------

/**
 * Whether the member did anything on the island on p_day (Bangkok): a
 * journal row (a check-in tap or a note), a quest started, a submission, a
 * work session started or ended, a help request, an evidence photo, a peer
 * check, a tree gift picked, or a visit (shift_quest__visited_on).
 */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_active(p_member uuid, p_day date)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_from timestamptz := public.shift_quest__bkk_start(p_day);
  v_to timestamptz := public.shift_quest__bkk_start(p_day + 1);
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.shift_quest_progress g
                 WHERE g.member_id = p_member AND g.created_at >= v_from AND g.created_at < v_to)
    OR EXISTS (SELECT 1 FROM public.shift_quest_instances i
               WHERE i.member_id = p_member AND i.created_at >= v_from AND i.created_at < v_to)
    OR EXISTS (SELECT 1 FROM public.shift_quest_submissions s
               WHERE s.submitted_by = p_member AND s.created_at >= v_from AND s.created_at < v_to)
    OR EXISTS (SELECT 1 FROM public.shift_quest_work_sessions w
               WHERE w.member_id = p_member
                 AND ((w.started_at >= v_from AND w.started_at < v_to) OR (w.ended_at >= v_from AND w.ended_at < v_to)))
    OR EXISTS (SELECT 1 FROM public.shift_quest_help_requests h
               WHERE h.member_id = p_member AND h.created_at >= v_from AND h.created_at < v_to)
    OR EXISTS (SELECT 1 FROM public.shift_quest_evidence_photos e
               WHERE e.member_id = p_member AND e.created_at >= v_from AND e.created_at < v_to)
    OR EXISTS (SELECT 1 FROM public.shift_quest_peer_checks c
               WHERE c.peer_id = p_member AND c.created_at >= v_from AND c.created_at < v_to)
    OR EXISTS (SELECT 1 FROM public.shift_quest_tree_gifts t
               WHERE t.member_id = p_member AND t.picked_at >= v_from AND t.picked_at < v_to)
    OR COALESCE(public.shift_quest__visited_on(p_member, p_day), false);
END;
$$;

/** Whether daily DMs may go on p_day: reminders_enabled and an active season that covers the day. */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_live(p_day date)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_season public.shift_quest_seasons := public.shift_quest__active_season();
BEGIN
  RETURN COALESCE((public.shift_quest__settings()).reminders_enabled, false)
    AND v_season.id IS NOT NULL
    AND p_day BETWEEN v_season.starts_on AND v_season.ends_on;
END;
$$;

/**
 * Who may get the daily DM at all: a student (onboarded, not erased, a
 * Discord link, no role), consent on file when the island requires it, and
 * daily_dm not false (null, never chose, is on).
 */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_member(p_member uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT m.daily_dm IS DISTINCT FROM false
      AND m.erased_at IS NULL
      AND m.discord_user_id IS NOT NULL
      AND m.onboarded_at IS NOT NULL
      AND cardinality(m.roles) = 0
      AND public.shift_quest__consent_ok(m.id)
    FROM public.shift_quest_members m WHERE m.id = p_member
  ), false);
$$;

/** The dedupe key of a member's daily DM: 'daily:<member>:<YYYY-MM-DD>'. */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_key(p_member uuid, p_day date)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 'daily:' || p_member::text || ':' || to_char(p_day, 'YYYY-MM-DD');
$$;

/** Whether a come-back DM ('away') was queued for the member on p_day and not dropped: then no daily DM that day. */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_comeback_today(p_member uuid, p_day date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.shift_quest_outbox o
    WHERE o.member_id = p_member AND o.kind = 'away' AND o.status <> 'dropped'
      AND o.created_at >= public.shift_quest__bkk_start(p_day)
      AND o.created_at < public.shift_quest__bkk_start(p_day + 1)
  );
$$;

/** How many students (onboarded, not erased, no role) were active on p_day. */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_active_count(p_day date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer FROM public.shift_quest_members m
  WHERE m.erased_at IS NULL AND m.onboarded_at IS NOT NULL AND cardinality(m.roles) = 0
    AND public.shift_quest__daily_active(m.id, p_day);
$$;

/**
 * The island-level facts shared by every daily DM of p_day: lanterns
 * {lit, target} when shift_quest__lanterns counts them, else active (the
 * students active today). Numbers only.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_island(p_day date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_l jsonb := public.shift_quest__lanterns(p_day);
  v_lit integer;
  v_target integer;
BEGIN
  IF jsonb_typeof(v_l -> 'lit') = 'number' AND jsonb_typeof(v_l -> 'target') = 'number' THEN
    v_lit := (v_l ->> 'lit')::numeric::integer;
    v_target := (v_l ->> 'target')::numeric::integer;
    IF v_target BETWEEN 1 AND 10000 AND v_lit BETWEEN 0 AND 10000 THEN
      RETURN jsonb_build_object('lanterns', jsonb_build_object('lit', LEAST(v_lit, v_target), 'target', v_target));
    END IF;
  END IF;
  RETURN jsonb_build_object('active', public.shift_quest__daily_active_count(p_day));
END;
$$;

/**
 * The member's own facts for p_day: gift (true only when an unpicked gift
 * waits at their current project's tree) and team (how many of their active
 * teammates on it wrote a journal note that day, only when more than 0).
 * Never a name, a day count or anything about the member's own absence.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_mine(p_member uuid, p_day date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_project uuid;
  v_team integer := 0;
  v_gift boolean := false;
BEGIN
  SELECT m.current_project_id INTO v_project FROM public.shift_quest_members m WHERE m.id = p_member;
  IF v_project IS NOT NULL AND public.shift_quest__is_teammate(v_project, p_member) THEN
    v_gift := EXISTS (SELECT 1 FROM public.shift_quest_tree_gifts g WHERE g.project_id = v_project AND g.picked IS NULL);
    SELECT count(DISTINCT pm.member_id)::integer INTO v_team
    FROM public.shift_quest_project_members pm
    JOIN public.shift_quest_progress g ON g.member_id = pm.member_id
    WHERE pm.project_id = v_project AND pm.status = 'active' AND pm.member_id <> p_member
      AND g.kind = 'note'
      AND g.created_at >= public.shift_quest__bkk_start(p_day)
      AND g.created_at < public.shift_quest__bkk_start(p_day + 1);
  END IF;
  RETURN jsonb_strip_nulls(jsonb_build_object(
    'gift', CASE WHEN v_gift THEN true END,
    'team', CASE WHEN v_team > 0 THEN v_team END
  ));
END;
$$;

/**
 * The outbox claim's check for a 'daily' DM at p_now: the member may get it
 * (shift_quest__daily_member), daily DMs are live today, it is the day the
 * key names, the hour is daily_hour to 21:59 Bangkok, the member is still
 * not active today and got no come-back DM today.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_due(p_member uuid, p_dedupe text, p_now timestamptz)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_local timestamp := p_now AT TIME ZONE 'Asia/Bangkok';
  v_day date := (p_now AT TIME ZONE 'Asia/Bangkok')::date;
BEGIN
  RETURN p_dedupe IS NOT DISTINCT FROM public.shift_quest__daily_key(p_member, v_day)
    AND public.shift_quest__daily_member(p_member)
    AND public.shift_quest__daily_live(v_day)
    AND extract(hour FROM v_local) BETWEEN (public.shift_quest__settings()).daily_hour AND 21
    AND NOT public.shift_quest__daily_active(p_member, v_day)
    AND NOT public.shift_quest__daily_comeback_today(p_member, v_day);
END;
$$;

/** The daily DM state for /settings and the island: {enabled, dm, hour}; dm is null for staff. */
CREATE OR REPLACE FUNCTION public.shift_quest__daily_json(p_member uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.shift_quest_settings := public.shift_quest__settings();
  v_m public.shift_quest_members;
BEGIN
  SELECT * INTO v_m FROM public.shift_quest_members WHERE id = p_member;
  RETURN jsonb_build_object(
    'enabled', COALESCE(s.reminders_enabled, false),
    'dm', CASE WHEN FOUND AND cardinality(v_m.roles) = 0 THEN v_m.daily_dm IS DISTINCT FROM false END,
    'hour', s.daily_hour
  );
END;
$$;

/**
 * When a peer check lands: the submitter's notice 'peer_checked' {title},
 * at most one per submission a Bangkok day, plus the update DM when it is on
 * (shift_quest__notify). Never the peer's name or line.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__peer_landed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_submitter uuid;
  v_title text;
BEGIN
  SELECT s.submitted_by, i.title INTO v_submitter, v_title
  FROM public.shift_quest_submissions s
  JOIN public.shift_quest_instances i ON i.id = s.instance_id
  WHERE s.id = NEW.submission_id;
  IF v_submitter IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.shift_quest_members m WHERE m.id = v_submitter AND m.erased_at IS NULL
  ) THEN
    PERFORM public.shift_quest__notify(
      v_submitter,
      'peer_checked:' || NEW.submission_id::text || ':' || to_char(public.shift_quest__bkk_today(), 'YYYY-MM-DD'),
      'peer_checked',
      jsonb_build_object('title', v_title),
      NEW.submission_id
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS shift_quest_peer_checks_landed ON public.shift_quest_peer_checks;
CREATE TRIGGER shift_quest_peer_checks_landed
  AFTER INSERT ON public.shift_quest_peer_checks
  FOR EACH ROW EXECUTE FUNCTION public.shift_quest__peer_landed();

-- ---------------------------------------------------------------------------
-- The daily DM: the state, the choice, the queue
-- ---------------------------------------------------------------------------

/**
 * The daily DM state for Discord /settings and the island: {enabled, dm,
 * hour}. Same gate as shift_quest_away_state: a null or unknown actor, or
 * one who has not finished /start and holds no role, is 'sq:not_started'.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_daily_state(p_actor text)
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
  RETURN public.shift_quest__daily_json(v_member.id);
END;
$$;

/**
 * A student turns the daily DM on or off (the island's settings or Discord
 * /settings). Staff are 'sq:not_allowed', a null answer 'sq:bad_input'. Off
 * also drops a daily DM still waiting to go. Audited daily_dm_on or
 * daily_dm_off. Returns the new state.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_daily_set(p_actor text, p_on boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
BEGIN
  IF v_member.onboarded_at IS NULL AND cardinality(v_member.roles) = 0 THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  IF cardinality(v_member.roles) > 0 THEN
    PERFORM public.shift_quest__fail('not_allowed');
  END IF;
  IF p_on IS NULL THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;

  UPDATE public.shift_quest_members
  SET daily_dm = p_on, daily_dm_at = now(), updated_at = now()
  WHERE id = v_member.id;

  IF NOT p_on THEN
    UPDATE public.shift_quest_outbox SET status = 'dropped', last_error = 'opted_out'
    WHERE member_id = v_member.id AND kind = 'daily' AND status IN ('pending', 'blocked');
  END IF;

  PERFORM public.shift_quest__audit(v_member.id, CASE WHEN p_on THEN 'daily_dm_on' ELSE 'daily_dm_off' END,
                                    'member', v_member.id);
  RETURN public.shift_quest__daily_json(v_member.id);
END;
$$;

/**
 * The bot's minute step: at daily_hour Bangkok, while daily DMs are live
 * (reminders_enabled, an active season covering today), queues one 'daily'
 * DM for each student who may get it, has not been active today and got no
 * come-back DM today. Dedupe 'daily:<member>:<day>': one a day at most.
 * Returns how many it queued.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_enqueue_daily(p_now timestamptz DEFAULT now())
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.shift_quest_settings := public.shift_quest__settings();
  v_local timestamp := p_now AT TIME ZONE 'Asia/Bangkok';
  v_today date := (p_now AT TIME ZONE 'Asia/Bangkok')::date;
  v_island jsonb;
  v_count integer;
BEGIN
  IF extract(hour FROM v_local) <> s.daily_hour OR NOT public.shift_quest__daily_live(v_today) THEN
    RETURN 0;
  END IF;
  v_island := public.shift_quest__daily_island(v_today);

  INSERT INTO public.shift_quest_outbox (dedupe_key, target_kind, member_id, kind, params)
  SELECT public.shift_quest__daily_key(m.id, v_today), 'dm', m.id, 'daily',
         v_island || public.shift_quest__daily_mine(m.id, v_today)
  FROM public.shift_quest_members m
  WHERE m.daily_dm IS DISTINCT FROM false AND m.erased_at IS NULL AND m.discord_user_id IS NOT NULL
    AND m.onboarded_at IS NOT NULL AND cardinality(m.roles) = 0
    AND public.shift_quest__consent_ok(m.id)
    AND NOT public.shift_quest__daily_active(m.id, v_today)
    AND NOT public.shift_quest__daily_comeback_today(m.id, v_today)
  ORDER BY m.id
  ON CONFLICT (dedupe_key) DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- Reviewer alerts
-- ---------------------------------------------------------------------------

/**
 * Who a staff-channel review post pings, read by the bot at send time:
 * {role_id, user_ids}. role_id is settings.reviewer_role_id (or null);
 * user_ids are the Discord ids of members holding the reviewer role, or of
 * admins when nobody does, at most 10. Staff only, never a student.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_reviewer_pings()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text := (public.shift_quest__settings()).reviewer_role_id;
  v_users text[];
BEGIN
  SELECT array_agg(x.discord_user_id ORDER BY x.discord_user_id) INTO v_users
  FROM (
    SELECT m.discord_user_id FROM public.shift_quest_members m
    WHERE 'reviewer' = ANY (m.roles) AND m.erased_at IS NULL AND m.discord_user_id IS NOT NULL
    ORDER BY m.discord_user_id LIMIT 10
  ) x;
  IF v_users IS NULL THEN
    SELECT array_agg(x.discord_user_id ORDER BY x.discord_user_id) INTO v_users
    FROM (
      SELECT m.discord_user_id FROM public.shift_quest_members m
      WHERE 'admin' = ANY (m.roles) AND m.erased_at IS NULL AND m.discord_user_id IS NOT NULL
      ORDER BY m.discord_user_id LIMIT 10
    ) x;
  END IF;
  RETURN jsonb_build_object('role_id', v_role, 'user_ids', to_jsonb(COALESCE(v_users, '{}'::text[])));
END;
$$;

/**
 * The bot's minute step: at review_overdue_hour Bangkok, one staff post a
 * day listing every submission still pending 24 hours after it was sent:
 * {total, items: [{submission_id, title, days}]} (the 10 oldest; days is
 * whole days waiting). Nothing when none waits. Dedupe
 * 'review_overdue:<day>'. Returns 1 when it queued the post, else 0.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_enqueue_review_overdue(p_now timestamptz DEFAULT now())
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.shift_quest_settings := public.shift_quest__settings();
  v_local timestamp := p_now AT TIME ZONE 'Asia/Bangkok';
  v_total integer;
  v_items jsonb;
  v_count integer;
BEGIN
  IF extract(hour FROM v_local) <> s.review_overdue_hour THEN
    RETURN 0;
  END IF;
  SELECT count(*)::integer INTO v_total
  FROM public.shift_quest_submissions sub
  WHERE sub.status = 'pending' AND sub.created_at <= p_now - interval '24 hours';
  IF v_total = 0 THEN
    RETURN 0;
  END IF;
  SELECT jsonb_agg(jsonb_build_object(
           'submission_id', x.id,
           'title', left(x.title, 80),
           'days', x.days
         ) ORDER BY x.created_at, x.id)
  INTO v_items
  FROM (
    SELECT sub.id, i.title, sub.created_at,
           floor(extract(epoch FROM (p_now - sub.created_at)) / 86400)::integer AS days
    FROM public.shift_quest_submissions sub
    JOIN public.shift_quest_instances i ON i.id = sub.instance_id
    WHERE sub.status = 'pending' AND sub.created_at <= p_now - interval '24 hours'
    ORDER BY sub.created_at, sub.id
    LIMIT 10
  ) x;

  INSERT INTO public.shift_quest_outbox (dedupe_key, target_kind, channel_key, kind, params)
  VALUES ('review_overdue:' || to_char(v_local::date, 'YYYY-MM-DD'), 'channel', 'staff', 'review_overdue',
          jsonb_build_object('total', v_total, 'items', v_items))
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- The website: "a mentor saw your work", and the social read
-- ---------------------------------------------------------------------------

/**
 * The web review page was opened by a reviewer or admin ('sq:not_authorized'
 * for anyone else, 'sq:not_found' for no such submission). The first open of
 * a pending submission by a staff member who is not conflicted records
 * seen_at and seen_by and gives the submitter the notice 'review_seen'
 * {title} (plus the update DM when it is on). Anything else (conflicted,
 * already seen, decided) changes nothing. Returns whether it marked.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_review_seen(p_actor text, p_submission uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_staff public.shift_quest_members := public.shift_quest__staff(p_actor, ARRAY['reviewer', 'admin']);
  v_instance uuid;
  v_sub public.shift_quest_submissions;
  v_inst public.shift_quest_instances;
BEGIN
  SELECT instance_id INTO v_instance FROM public.shift_quest_submissions WHERE id = p_submission;
  IF v_instance IS NULL THEN
    PERFORM public.shift_quest__fail('not_found');
  END IF;
  -- The quest first, as everything that changes a submission locks it.
  SELECT * INTO v_inst FROM public.shift_quest_instances WHERE id = v_instance FOR NO KEY UPDATE;
  SELECT * INTO v_sub FROM public.shift_quest_submissions WHERE id = p_submission;
  IF public.shift_quest__conflicted(v_staff.id, v_inst) OR v_sub.status <> 'pending' OR v_sub.seen_at IS NOT NULL THEN
    RETURN false;
  END IF;

  UPDATE public.shift_quest_submissions SET seen_at = now(), seen_by = v_staff.id WHERE id = v_sub.id;
  IF EXISTS (SELECT 1 FROM public.shift_quest_members m WHERE m.id = v_sub.submitted_by AND m.erased_at IS NULL) THEN
    PERFORM public.shift_quest__notify(
      v_sub.submitted_by, 'review_seen:' || v_sub.id::text, 'review_seen',
      jsonb_build_object('title', v_inst.title), v_sub.id
    );
  END IF;
  PERFORM public.shift_quest__audit(v_staff.id, 'review_seen', 'submission', v_sub.id);
  RETURN true;
END;
$$;

/**
 * What the island home shows about other people (see the header): seen,
 * checks, checked_today, peer_waiting, daily. Same gate as
 * shift_quest_away_state. Staff read empty lists, 0 and daily null.
 * Instance ids only for the caller's own quests; never a name.
 */
CREATE OR REPLACE FUNCTION public.shift_quest_social(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
  v_student boolean;
  v_from timestamptz := public.shift_quest__bkk_start(public.shift_quest__bkk_today());
BEGIN
  IF v_member.onboarded_at IS NULL AND cardinality(v_member.roles) = 0 THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  v_student := cardinality(v_member.roles) = 0 AND v_member.erased_at IS NULL;
  IF NOT v_student THEN
    RETURN jsonb_build_object('seen', '[]'::jsonb, 'checks', '[]'::jsonb, 'checked_today', 0,
                              'peer_waiting', 0, 'daily', NULL);
  END IF;
  RETURN jsonb_build_object(
    'seen', COALESCE((
      SELECT jsonb_agg(DISTINCT s.instance_id)
      FROM public.shift_quest_submissions s
      JOIN public.shift_quest_instances i ON i.id = s.instance_id
      WHERE i.member_id = v_member.id AND s.status = 'pending' AND s.seen_at IS NOT NULL
    ), '[]'::jsonb),
    'checks', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('instance_id', x.instance_id, 'count', x.n) ORDER BY x.instance_id)
      FROM (
        SELECT s.instance_id, count(*)::integer AS n
        FROM public.shift_quest_submissions s
        JOIN public.shift_quest_instances i ON i.id = s.instance_id
        JOIN public.shift_quest_peer_checks c ON c.submission_id = s.id AND c.hidden_at IS NULL
        WHERE i.member_id = v_member.id AND s.status = 'pending'
        GROUP BY s.instance_id
      ) x
    ), '[]'::jsonb),
    'checked_today', (
      SELECT count(*)::integer
      FROM public.shift_quest_submissions s
      JOIN public.shift_quest_instances i ON i.id = s.instance_id
      JOIN public.shift_quest_peer_checks c ON c.submission_id = s.id AND c.hidden_at IS NULL
      WHERE i.member_id = v_member.id AND c.created_at >= v_from
    ),
    'peer_waiting', (
      SELECT count(*)::integer FROM (
        SELECT s.id
        FROM public.shift_quest_submissions s
        WHERE s.status = 'pending' AND s.peer_open
          AND public.shift_quest__peer_can_check(v_member, s)
          AND NOT EXISTS (
            SELECT 1 FROM public.shift_quest_peer_checks c WHERE c.submission_id = s.id AND c.peer_id = v_member.id
          )
        LIMIT 20
      ) q
    ),
    'daily', public.shift_quest__daily_json(v_member.id)
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- The latest bodies plus this file's lines
-- ---------------------------------------------------------------------------

/**
 * Leases due messages to the bot (20261121090000_shift_quest_away's body,
 * plus the 'daily' kind of 20261130120000, checked again at send time).
 */
CREATE OR REPLACE FUNCTION public.shift_quest_outbox_claim(p_limit integer)
RETURNS TABLE (
  id uuid, kind text, params jsonb, channel_id text, dm_user_id text,
  member_user_id text, peer_user_id text, attempts integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.shift_quest_settings := public.shift_quest__settings();
  v_row public.shift_quest_outbox;
  v_channel text;
  v_dm text;
  v_member text;
  v_peer text;
BEGIN
  FOR v_row IN
    SELECT o.* FROM public.shift_quest_outbox o
    WHERE (o.status = 'pending' AND o.next_attempt_at <= now())
       OR (o.status = 'sending' AND o.lease_until < now())
    ORDER BY o.created_at
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 10), 1), 50)
    FOR UPDATE SKIP LOCKED
  LOOP
    v_channel := NULL; v_dm := NULL; v_member := NULL; v_peer := NULL;

    IF v_row.params ? 'member_id' AND v_row.params ->> 'member_id' IS NOT NULL THEN
      SELECT m.discord_user_id INTO v_member FROM public.shift_quest_members m
      WHERE m.id = (v_row.params ->> 'member_id')::uuid;
      IF v_member IS NULL THEN
        UPDATE public.shift_quest_outbox SET status = 'dropped', last_error = 'member_gone' WHERE shift_quest_outbox.id = v_row.id;
        CONTINUE;
      END IF;
    END IF;
    IF v_row.params ? 'peer_member_id' AND v_row.params ->> 'peer_member_id' IS NOT NULL THEN
      SELECT m.discord_user_id INTO v_peer FROM public.shift_quest_members m
      WHERE m.id = (v_row.params ->> 'peer_member_id')::uuid;
      IF v_peer IS NULL THEN
        UPDATE public.shift_quest_outbox SET status = 'dropped', last_error = 'member_gone' WHERE shift_quest_outbox.id = v_row.id;
        CONTINUE;
      END IF;
    END IF;

    IF v_row.target_kind = 'dm' THEN
      SELECT m.discord_user_id INTO v_dm FROM public.shift_quest_members m
      WHERE m.id = v_row.member_id
        AND m.erased_at IS NULL
        AND CASE v_row.kind
              WHEN 'reminder' THEN m.reminders_opt_in AND s.reminders_enabled
              WHEN 'nudge' THEN m.notify_dm
              -- 20261121090000_shift_quest_away: the come-back DM, checked again at send time.
              WHEN 'away' THEN public.shift_quest__away_due(m.id, v_row.dedupe_key, now())
              -- 20261130120000_shift_quest_social: the daily fact DM, checked again at send time.
              WHEN 'daily' THEN public.shift_quest__daily_due(m.id, v_row.dedupe_key, now())
              ELSE false
            END;
      IF v_dm IS NULL THEN
        UPDATE public.shift_quest_outbox SET status = 'dropped', last_error = 'opted_out' WHERE shift_quest_outbox.id = v_row.id;
        CONTINUE;
      END IF;
    ELSE
      v_channel := CASE v_row.channel_key
        WHEN 'help' THEN s.help_channel_id
        WHEN 'staff' THEN s.staff_channel_id
        WHEN 'celebrate' THEN s.celebrate_channel_id
        WHEN 'coworking' THEN s.coworking_channel_id
      END;
      -- Shared posts also stop while sharing is paused, and wait for it.
      IF v_channel IS NULL OR (v_row.channel_key IN ('celebrate', 'coworking') AND NOT s.sharing_enabled) THEN
        UPDATE public.shift_quest_outbox SET status = 'blocked',
          last_error = CASE WHEN v_channel IS NULL THEN 'channel_not_configured' ELSE 'sharing_paused' END
        WHERE shift_quest_outbox.id = v_row.id;
        CONTINUE;
      END IF;
    END IF;

    UPDATE public.shift_quest_outbox
    SET status = 'sending', lease_until = now() + interval '2 minutes', attempts = shift_quest_outbox.attempts + 1
    WHERE shift_quest_outbox.id = v_row.id;

    id := v_row.id; kind := v_row.kind; params := v_row.params; channel_id := v_channel; dm_user_id := v_dm;
    member_user_id := v_member; peer_user_id := v_peer; attempts := v_row.attempts + 1;
    RETURN NEXT;
  END LOOP;
END;
$$;

/**
 * One setting at a time (20261120120000_shift_quest_deep_fire's body, plus
 * 'reviewer_role' from 20261130120000: the Discord role the staff channel's
 * review posts ping, a role id or empty to clear).
 */
CREATE OR REPLACE FUNCTION public.shift_quest_admin_set(p_actor text, p_key text, p_value text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me public.shift_quest_members := public.shift_quest__staff(p_actor, ARRAY['admin']);
  v_value text := public.shift_quest__trim(p_value);
  v_on boolean := lower(COALESCE(p_value, '')) IN ('on', 'true', '1');
  v_blockers jsonb;
BEGIN
  PERFORM 1 FROM public.shift_quest_settings WHERE id FOR NO KEY UPDATE;

  CASE p_key
    WHEN 'awards', 'redemption', 'sharing', 'reminders' THEN
      IF v_on THEN
        v_blockers := public.shift_quest__blockers() -> p_key;
        IF jsonb_array_length(v_blockers) > 0 THEN
          RAISE EXCEPTION 'sq:config_incomplete' USING ERRCODE = 'P0001', DETAIL = v_blockers::text;
        END IF;
      END IF;
      EXECUTE format('UPDATE public.shift_quest_settings SET %I = $1 WHERE id', p_key || '_enabled') USING v_on;
      -- Redemption depends on awards: pausing awards pauses redemption too.
      IF p_key = 'awards' AND NOT v_on THEN
        UPDATE public.shift_quest_settings SET redemption_enabled = false WHERE id;
      END IF;
    -- live_channel and suggest_channel: 20261111094000_shift_quest_live;
    -- news_channel: 20261118130000_shift_quest_island_news_daily;
    -- deepfire_channel: 20261120120000_shift_quest_deep_fire. No outbox
    -- message waits for any of them, so the release below finds nothing.
    WHEN 'help_channel', 'staff_channel', 'celebrate_channel', 'coworking_channel',
         'live_channel', 'suggest_channel', 'news_channel', 'deepfire_channel' THEN
      IF v_value IS NOT NULL AND v_value !~ '^[0-9]{5,25}$' THEN
        PERFORM public.shift_quest__fail('bad_input');
      END IF;
      EXECUTE format('UPDATE public.shift_quest_settings SET %I = $1 WHERE id', p_key || '_id') USING v_value;
      IF p_key = 'celebrate_channel' AND v_value IS NULL THEN
        UPDATE public.shift_quest_settings SET sharing_enabled = false WHERE id;
      END IF;
      -- Messages that waited for this channel can go now.
      IF v_value IS NOT NULL THEN
        UPDATE public.shift_quest_outbox
        SET status = 'pending', next_attempt_at = now(), last_error = NULL
        WHERE status = 'blocked' AND channel_key = replace(p_key, '_channel', '');
      END IF;
    -- 20261130120000_shift_quest_social: the role the staff channel's review posts ping.
    WHEN 'reviewer_role' THEN
      IF v_value IS NOT NULL AND v_value !~ '^[0-9]{5,25}$' THEN
        PERFORM public.shift_quest__fail('bad_input');
      END IF;
      UPDATE public.shift_quest_settings SET reviewer_role_id = v_value WHERE id;
    WHEN 'student_role_add', 'student_role_remove' THEN
      IF v_value IS NULL OR v_value !~ '^[0-9]{5,25}$' THEN
        PERFORM public.shift_quest__fail('bad_input');
      END IF;
      UPDATE public.shift_quest_settings
      SET student_role_ids = CASE WHEN p_key = 'student_role_add'
        THEN array_append(array_remove(student_role_ids, v_value), v_value)
        ELSE array_remove(student_role_ids, v_value) END
      WHERE id;
    WHEN 'reward_terms', 'redemption_terms', 'fulfillment_process', 'fulfillment_owner' THEN
      IF char_length(v_value) > 3000 THEN
        PERFORM public.shift_quest__fail('text_too_long');
      END IF;
      EXECUTE format('UPDATE public.shift_quest_settings SET %I = $1 WHERE id', p_key) USING v_value;
      -- Clearing what a live feature depends on switches it off.
      IF v_value IS NULL THEN
        UPDATE public.shift_quest_settings
        SET awards_enabled = awards_enabled AND p_key <> 'reward_terms',
            redemption_enabled = false
        WHERE id;
      END IF;
    ELSE
      -- Switches from later migrations ('squads', 20261111090800_shift_quests_seasons)
      -- need nothing published first; an unknown key is bad_input.
      IF NOT public.shift_quest__set_feature(p_key, v_on) THEN
        PERFORM public.shift_quest__fail('bad_input');
      END IF;
  END CASE;

  UPDATE public.shift_quest_settings SET updated_by = v_me.id, updated_at = now() WHERE id;
  PERFORM public.shift_quest__audit(v_me.id, 'settings_' || p_key, 'settings', NULL);
  RETURN public.shift_quest_admin_status(p_actor);
END;
$$;

/** 20261121090000_shift_quest_away's body, plus reviewer_role_set, daily_hour and review_overdue_hour (20261130120000). */
CREATE OR REPLACE FUNCTION public.shift_quest_admin_status(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me public.shift_quest_members := public.shift_quest__staff(p_actor, ARRAY['admin']);
  s public.shift_quest_settings := public.shift_quest__settings();
BEGIN
  RETURN jsonb_build_object(
    'settings', jsonb_build_object(
      'student_role_ids', to_jsonb(s.student_role_ids),
      'help_channel_id', s.help_channel_id,
      'staff_channel_id', s.staff_channel_id,
      'celebrate_channel_id', s.celebrate_channel_id,
      'coworking_channel_id', s.coworking_channel_id,
      -- 20261111094000_shift_quest_live.
      'live_channel_id', s.live_channel_id,
      'suggest_channel_id', s.suggest_channel_id,
      -- 20261118130000_shift_quest_island_news_daily.
      'news_channel_id', s.news_channel_id,
      -- 20261120120000_shift_quest_deep_fire: the deep fire's lobby.
      'deepfire_channel_id', s.deepfire_channel_id,
      'awards_enabled', s.awards_enabled,
      'redemption_enabled', s.redemption_enabled,
      'sharing_enabled', s.sharing_enabled,
      'reminders_enabled', s.reminders_enabled,
      'reward_terms', s.reward_terms IS NOT NULL,
      'redemption_terms', s.redemption_terms IS NOT NULL,
      'fulfillment_process', s.fulfillment_process IS NOT NULL,
      'fulfillment_owner', s.fulfillment_owner,
      -- 20261111090800_shift_quests_seasons (off before it; hook in 20261111090700).
      'squads_enabled', COALESCE((public.shift_quest__feature_flags() ->> 'squads')::boolean, false),
      -- 20261118150000_shift_quest_campfire_call.
      'campfire_call_enabled', s.campfire_call_enabled,
      'campfire_call_ping', s.campfire_call_ping,
      -- 20261121090000_shift_quest_away: the come-back DM and the return card.
      'away_enabled', s.away_enabled,
      -- 20261130120000_shift_quest_social: who review posts ping, and when the daily posts go.
      -- Whether it is set, never the id: the website's status passes every key but *_channel_id through.
      'reviewer_role_set', s.reviewer_role_id IS NOT NULL,
      'daily_hour', s.daily_hour,
      'review_overdue_hour', s.review_overdue_hour
    ),
    'live', jsonb_build_object(
      'awards', public.shift_quest__awards_live(),
      'redemption', public.shift_quest__redemption_live()
    ),
    'blockers', public.shift_quest__blockers(),
    'rules', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('key', key, 'version', version, 'amount', amount,
                                          'cap', cap_per_member, 'team_allocation', team_allocation) ORDER BY key)
      FROM public.shift_quest_reward_rules WHERE status = 'published'
    ), '[]'::jsonb),
    'staff', jsonb_build_object(
      'admin', (SELECT count(*) FROM public.shift_quest_members WHERE 'admin' = ANY (roles)),
      'reviewer', (SELECT count(*) FROM public.shift_quest_members WHERE 'reviewer' = ANY (roles)),
      'fulfillment', (SELECT count(*) FROM public.shift_quest_members WHERE 'fulfillment' = ANY (roles))
    ),
    'outbox', jsonb_build_object(
      'pending', (SELECT count(*) FROM public.shift_quest_outbox WHERE status IN ('pending', 'sending')),
      'blocked', (SELECT count(*) FROM public.shift_quest_outbox WHERE status = 'blocked'),
      'failed', (SELECT count(*) FROM public.shift_quest_outbox WHERE status = 'failed')
    ),
    'data_requests_open', (SELECT count(*) FROM public.shift_quest_data_requests WHERE status = 'open')
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Privileges, per function (no grant loop here)
-- ---------------------------------------------------------------------------

-- Helpers: no login runs them, service_role included. Supabase's default
-- privileges grant every new function to anon, authenticated and
-- service_role, and Postgres to PUBLIC: take those back.
REVOKE ALL ON FUNCTION
  public.shift_quest__visited_on(uuid, date),
  public.shift_quest__lanterns(date),
  public.shift_quest__daily_active(uuid, date),
  public.shift_quest__daily_live(date),
  public.shift_quest__daily_member(uuid),
  public.shift_quest__daily_key(uuid, date),
  public.shift_quest__daily_comeback_today(uuid, date),
  public.shift_quest__daily_active_count(date),
  public.shift_quest__daily_island(date),
  public.shift_quest__daily_mine(uuid, date),
  public.shift_quest__daily_due(uuid, text, timestamptz),
  public.shift_quest__daily_json(uuid),
  public.shift_quest__peer_landed()
FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;

-- The bot's only: the two queues and the pings.
REVOKE ALL ON FUNCTION
  public.shift_quest_enqueue_daily(timestamptz),
  public.shift_quest_enqueue_review_overdue(timestamptz),
  public.shift_quest_reviewer_pings()
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.shift_quest_enqueue_daily(timestamptz),
  public.shift_quest_enqueue_review_overdue(timestamptz),
  public.shift_quest_reviewer_pings()
TO service_role, shift_quest_bot;

-- The bot's and the website's: the daily DM state and choice.
REVOKE ALL ON FUNCTION
  public.shift_quest_daily_state(text),
  public.shift_quest_daily_set(text, boolean)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.shift_quest_daily_state(text),
  public.shift_quest_daily_set(text, boolean)
TO service_role, shift_quest_bot;

-- The website's only: the seen mark and the social read.
REVOKE ALL ON FUNCTION
  public.shift_quest_review_seen(text, uuid),
  public.shift_quest_social(text)
FROM PUBLIC, anon, authenticated, shift_quest_bot;
GRANT EXECUTE ON FUNCTION
  public.shift_quest_review_seen(text, uuid),
  public.shift_quest_social(text)
TO service_role;

-- The replaced functions (shift_quest_outbox_claim, shift_quest_admin_set,
-- shift_quest_admin_status) keep the grants they already have.

-- Skipped where the web role does not exist (it is made by 20261111090900_shift_quests_board).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shift_quest_web') THEN
    REVOKE ALL ON FUNCTION
      public.shift_quest__visited_on(uuid, date),
      public.shift_quest__lanterns(date),
      public.shift_quest__daily_active(uuid, date),
      public.shift_quest__daily_live(date),
      public.shift_quest__daily_member(uuid),
      public.shift_quest__daily_key(uuid, date),
      public.shift_quest__daily_comeback_today(uuid, date),
      public.shift_quest__daily_active_count(date),
      public.shift_quest__daily_island(date),
      public.shift_quest__daily_mine(uuid, date),
      public.shift_quest__daily_due(uuid, text, timestamptz),
      public.shift_quest__daily_json(uuid),
      public.shift_quest__peer_landed(),
      public.shift_quest_enqueue_daily(timestamptz),
      public.shift_quest_enqueue_review_overdue(timestamptz),
      public.shift_quest_reviewer_pings()
    FROM shift_quest_web;
    GRANT EXECUTE ON FUNCTION
      public.shift_quest_daily_state(text),
      public.shift_quest_daily_set(text, boolean),
      public.shift_quest_review_seen(text, uuid),
      public.shift_quest_social(text)
    TO shift_quest_web;
  END IF;
END;
$$;
