-- SHIFT High Island: "คุยกับพี่", a talk with a mentor on demand (code name talk, Linear HAC-104).
--
-- Founder decisions, 2026-11-30: the island gets students talking to more
-- mentors and posting more progress updates. A student taps "คุยกับพี่" on the
-- island and picks "อัปเดตความคืบหน้า" (progress) or "ติด อยากคุย" (stuck).
-- The mentors who answer (members with the app role reviewer or admin) get a
-- Discord ping on their phone: the staff channel's card mentions the
-- configured reviewer role, with one button, "ไปเลย". The first mentor who
-- taps it is the one who goes: the bot picks a work room (the voice rooms
-- under "ทำงานด้วยกัน", 20261130160000 / handlers/workrooms.ts) and posts in
-- the community help channel that a mentor is waiting there, pinging the
-- student (and the whole team when the team shows its name). If nobody taps
-- within 15 minutes, the help channel tells the student so, and the request
-- stays in the mentors' help queue like any help request.
--
-- It extends the existing help flow instead of building a second one: each
-- talk request IS a help request (shift_quest_help_requests, visibility
-- 'mentors', source 'student'), so it shows in /review help and the web help
-- queue, counts against the same caps (shift_quest__cap 'help') and is
-- withdrawn, claimed and resolved the same way. The talk row only adds the
-- kind, who answered, when, and in which room.
--
-- Safeguarding (docs/project/PROJECTSEED-SAFEGUARDING.md): group voice only.
-- The room is a public work room every student can see and join, never a 1:1
-- call or a DM. The alert to mentors is a Discord ping in the staff channel,
-- never a phone call. The student hears back in the community help channel,
-- never by DM. Teammates are pinged only when the team shows its name
-- (shift_quest__name_visible: every active member opted in and has consent),
-- the same rule as the tree_grew post: a team that hides its name is never
-- revealed by a ping. Asking needs consent on file when the island requires
-- it (the answer is a public post that mentions the student), as for a
-- community help request.
--
-- This file adds:
--
--   * shift_quest_settings.talk_enabled (off by default) and talk_from /
--     talk_to (19:00 to 22:00 Bangkok by default, within 08:00 to 23:00,
--     from before to). The switch is /admin feature talk or /admin talk
--     (shift_quest__set_feature 'talk'); the hours are /admin talk
--     (shift_quest_admin_talk).
--   * shift_quest_talk_requests(id, help_id, member_id, kind, status,
--     created_at, answered_by, answered_at, room_channel_id, missed_at): one
--     row per talk request. RLS on, no policies, no grant but service_role's:
--     reached only through the functions below. No text: the student's line
--     lives on the help request. Deleted with its help request (erasure).
--   * The website's (shift_quest_web and service_role, never the bot's):
--       - shift_quest_talk_state(actor): null when the switch is off or the
--         caller is staff; else {open, from 'HH:MI', to 'HH:MI', later_today,
--         wait_minutes, latest: null | {id, kind, status 'waiting' |
--         'answered' | 'missed', asked_at, answered_at (unix seconds),
--         room_channel_id (only when answered)}}. latest is the caller's
--         newest request of this Bangkok day. A waiting request older than 15
--         minutes reads 'missed' before the sweep marks it.
--       - shift_quest_talk_ask(actor, kind, summary, instance): files the
--         request: students only ('sq:not_allowed' for staff), the switch on
--         ('sq:talk_off'), inside the hours ('sq:talk_closed'), consent on
--         file when required ('sq:help_consent'), the instance the caller's
--         own ('sq:not_found'), the help caps ('sq:too_many_open'). One
--         waiting request at a time: asking again while one waits returns
--         the state and files nothing. Queues the staff card (outbox kind
--         'talk_request', staff channel, dedupe 'talk:<id>'). Audited
--         talk_ask. Returns the state.
--   * The bot's (shift_quest_bot and service_role, never the website's):
--       - shift_quest_talk_answer(actor, talk, room): a reviewer or admin
--         answers ("ไปเลย"). The first answer wins: it records who, when and
--         the room, claims the help request, and queues the help channel's
--         post (outbox kind 'talk_answered', dedupe 'talk_answered:<id>').
--         A later tap returns {first: false} with the room and who answered,
--         changing nothing. 'sq:talk_over' when the help request was
--         withdrawn or resolved, or the request is over 3 hours old. A
--         request already marked missed can still be answered. Audited
--         talk_answer. Returns {first, room_channel_id, answered_by_user_id,
--         answered_at}.
--       - shift_quest_talk_sweep(): every minute. Marks each request still
--         waiting after 15 minutes missed and queues the help channel's note
--         (outbox kind 'talk_missed', dedupe 'talk_missed:<id>'); a request
--         whose help was withdrawn meanwhile is marked with no note. Audited
--         talk_missed (no actor). Returns how many it marked.
--       - shift_quest_talk_post(talk): the help channel post's read at send
--         time: {kind, room_channel_id, team_user_ids}: the requester's
--         active teammates' Discord ids, only while the team shows its name,
--         else []. Null when the request is gone.
--       - shift_quest_admin_talk(actor, from, to): admins only. With from and
--         to ('HH:MI') sets the hours (audited settings_talk_hours); with
--         neither, reads. Returns {enabled, from, to, open, wait_minutes,
--         week, recent}: week as in the admin status, recent the 10 newest
--         requests {asked_at, kind, status, answered_at, minutes,
--         student_user_id, answered_by_user_id} for staff (who answered and
--         when).
--   * shift_quest__set_feature (20261130140000's body plus 'talk') and
--     shift_quest_admin_status (20261130140000's body plus talk_enabled,
--     talk_from, talk_to and talk: the last 7 days' {asked, answered,
--     answered_late, missed, waiting, median_minutes}: requests, answers and
--     the median minutes from asking to "ไปเลย").
--
-- shift_quest_schema_version() is not changed (other files this week leave
-- it too): the website and the bot detect these functions by calling them
-- and treat SQLSTATE 42883 (undefined function) as "not yet".
--
-- Grants are per function, no grant loop. Mirrored in
-- supabase/tests/shift_quests/run-local.sh (web_only and web_allow),
-- db_rules.ts, web_board.ts, web_canvas.ts, talk.ts and
-- docs/runbooks/shift-high-island-checks.sql.
--
-- Prod-first apply: additive and idempotent (ADD COLUMN IF NOT EXISTS,
-- CREATE TABLE / INDEX IF NOT EXISTS, a named CHECK added only when missing,
-- CREATE OR REPLACE with unchanged signatures and return types for replaced
-- functions, grants re-asserted). Needs 20261130140000 applied first. No
-- existing CHECK, table or outbox kind is touched: the outbox's kind CHECK
-- (^[a-z_]{2,40}$) and its channel keys 'staff' and 'help' already allow
-- these posts.

-- ---------------------------------------------------------------------------
-- Settings and the table
-- ---------------------------------------------------------------------------

ALTER TABLE public.shift_quest_settings
  ADD COLUMN IF NOT EXISTS talk_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.shift_quest_settings
  ADD COLUMN IF NOT EXISTS talk_from time NOT NULL DEFAULT '19:00'
  CHECK (talk_from BETWEEN time '08:00' AND time '23:00');
ALTER TABLE public.shift_quest_settings
  ADD COLUMN IF NOT EXISTS talk_to time NOT NULL DEFAULT '22:00'
  CHECK (talk_to BETWEEN time '08:00' AND time '23:00');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.shift_quest_settings'::regclass AND conname = 'shift_quest_settings_talk_hours'
  ) THEN
    ALTER TABLE public.shift_quest_settings
      ADD CONSTRAINT shift_quest_settings_talk_hours CHECK (talk_from < talk_to);
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.shift_quest_talk_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The help request it is: the student's line, the queue, the caps. Erasure deletes both.
  help_id uuid NOT NULL UNIQUE REFERENCES public.shift_quest_help_requests(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.shift_quest_members(id) ON DELETE CASCADE,
  -- 'progress': อัปเดตความคืบหน้า. 'stuck': ติด อยากคุย.
  kind text NOT NULL CHECK (kind IN ('progress', 'stuck')),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'answered', 'missed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- The mentor who tapped "ไปเลย" first, when, and the work room the bot picked.
  answered_by uuid NULL REFERENCES public.shift_quest_members(id) ON DELETE SET NULL,
  answered_at timestamptz NULL,
  room_channel_id text NULL CHECK (room_channel_id IS NULL OR room_channel_id ~ '^[0-9]{5,25}$'),
  -- When the sweep found it still waiting after 15 minutes (kept when a mentor answers later).
  missed_at timestamptz NULL,
  CONSTRAINT shift_quest_talk_answered CHECK (
    (status = 'answered') = (answered_at IS NOT NULL)
    AND (status <> 'answered' OR room_channel_id IS NOT NULL)
  )
);

COMMENT ON TABLE public.shift_quest_talk_requests IS
  'SHIFT Island "คุยกับพี่": one row per talk request (its help request, the kind, who answered, when, the room). No text, no name.';

CREATE INDEX IF NOT EXISTS shift_quest_talk_requests_member
  ON public.shift_quest_talk_requests (member_id, created_at);
CREATE INDEX IF NOT EXISTS shift_quest_talk_requests_created
  ON public.shift_quest_talk_requests (created_at);
CREATE INDEX IF NOT EXISTS shift_quest_talk_requests_waiting
  ON public.shift_quest_talk_requests (created_at) WHERE status = 'waiting';

ALTER TABLE public.shift_quest_talk_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.shift_quest_talk_requests FROM PUBLIC, anon, authenticated, shift_quest_bot;
GRANT ALL ON TABLE public.shift_quest_talk_requests TO service_role;

-- ---------------------------------------------------------------------------
-- Helpers (nobody's)
-- ---------------------------------------------------------------------------

/** How long a request waits for a mentor before the help channel hears it is still in the queue. */
CREATE OR REPLACE FUNCTION public.shift_quest__talk_wait()
RETURNS interval
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$ SELECT interval '15 minutes'; $$;

/** Whether a mentor can be asked at p_now: the switch on and the Bangkok time inside the hours. */
CREATE OR REPLACE FUNCTION public.shift_quest__talk_open(p_now timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT s.talk_enabled
      AND (p_now AT TIME ZONE 'Asia/Bangkok')::time >= s.talk_from
      AND (p_now AT TIME ZONE 'Asia/Bangkok')::time < s.talk_to
    FROM public.shift_quest_settings s WHERE s.id
  ), false);
$$;

/** A request's status as a reader should see it at p_now: still waiting past the wait reads 'missed'. */
CREATE OR REPLACE FUNCTION public.shift_quest__talk_status(p_row public.shift_quest_talk_requests, p_now timestamptz)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_row.status = 'waiting' AND p_row.created_at <= p_now - public.shift_quest__talk_wait() THEN 'missed'
    ELSE p_row.status
  END;
$$;

/** The member's state for the island at p_now (see the header); null when the switch is off. */
CREATE OR REPLACE FUNCTION public.shift_quest__talk_state(p_member uuid, p_now timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.shift_quest_settings := public.shift_quest__settings();
  v_local timestamp := p_now AT TIME ZONE 'Asia/Bangkok';
  v_row public.shift_quest_talk_requests;
  v_status text;
BEGIN
  IF NOT COALESCE(s.talk_enabled, false) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_row FROM public.shift_quest_talk_requests t
  WHERE t.member_id = p_member
    AND (t.created_at AT TIME ZONE 'Asia/Bangkok')::date = v_local::date
    AND t.created_at <= p_now
  ORDER BY t.created_at DESC
  LIMIT 1;
  IF FOUND THEN
    v_status := public.shift_quest__talk_status(v_row, p_now);
  END IF;
  RETURN jsonb_build_object(
    'open', public.shift_quest__talk_open(p_now),
    'from', to_char(s.talk_from, 'HH24:MI'),
    'to', to_char(s.talk_to, 'HH24:MI'),
    'later_today', v_local::time < s.talk_from,
    'wait_minutes', (extract(epoch FROM public.shift_quest__talk_wait()) / 60)::integer,
    'latest', CASE WHEN v_row.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id', v_row.id,
      'kind', v_row.kind,
      'status', v_status,
      'asked_at', floor(extract(epoch FROM v_row.created_at))::bigint,
      'answered_at', CASE WHEN v_row.answered_at IS NULL THEN NULL ELSE floor(extract(epoch FROM v_row.answered_at))::bigint END,
      'room_channel_id', CASE WHEN v_status = 'answered' THEN v_row.room_channel_id END
    ) END
  );
END;
$$;

/**
 * Marks every request still waiting after the wait as missed, at p_now, and
 * queues the help channel's note for each one whose help request is still
 * open (a withdrawn or resolved one is marked with no note). Returns how many
 * it marked.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__talk_sweep(p_now timestamptz)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_count integer := 0;
BEGIN
  FOR v_row IN
    SELECT t.id, t.member_id, t.kind, h.status AS help_status
    FROM public.shift_quest_talk_requests t
    JOIN public.shift_quest_help_requests h ON h.id = t.help_id
    WHERE t.status = 'waiting' AND t.created_at <= p_now - public.shift_quest__talk_wait()
    ORDER BY t.created_at
    FOR UPDATE OF t SKIP LOCKED
  LOOP
    UPDATE public.shift_quest_talk_requests SET status = 'missed', missed_at = p_now WHERE id = v_row.id;
    IF v_row.help_status IN ('open', 'claimed') THEN
      PERFORM public.shift_quest__post('talk_missed:' || v_row.id, 'help', 'talk_missed',
        jsonb_build_object('member_id', v_row.member_id, 'talk_id', v_row.id, 'kind', v_row.kind));
    END IF;
    PERFORM public.shift_quest__audit(NULL, 'talk_missed', 'talk', v_row.id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

/**
 * Files a talk request for the member at p_now (the caller's checks, student
 * and consent, are done by shift_quest_talk_ask). Returns the talk id, or the
 * waiting one's when one already waits.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__talk_ask(
  p_member uuid, p_kind text, p_summary text, p_instance uuid, p_now timestamptz
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members;
  v_summary text := public.shift_quest__check_len(p_summary, 1000, true);
  v_waiting uuid;
  v_help uuid;
  v_id uuid;
BEGIN
  IF p_kind IS NULL OR p_kind NOT IN ('progress', 'stuck') THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  IF NOT COALESCE((SELECT talk_enabled FROM public.shift_quest_settings WHERE id), false) THEN
    PERFORM public.shift_quest__fail('talk_off');
  END IF;
  IF NOT public.shift_quest__talk_open(p_now) THEN
    PERFORM public.shift_quest__fail('talk_closed');
  END IF;
  SELECT * INTO v_member FROM public.shift_quest_members WHERE id = p_member;
  IF p_instance IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.shift_quest_instances WHERE id = p_instance AND member_id = p_member
  ) THEN
    PERFORM public.shift_quest__fail('not_found');
  END IF;

  -- One request at a time per member, under concurrent taps.
  PERFORM pg_advisory_xact_lock(hashtext('shift_quest_talk:' || p_member));
  -- A request past its wait no longer counts as waiting: settle it first.
  PERFORM public.shift_quest__talk_sweep(p_now);
  SELECT t.id INTO v_waiting FROM public.shift_quest_talk_requests t
  JOIN public.shift_quest_help_requests h ON h.id = t.help_id
  WHERE t.member_id = p_member AND t.status = 'waiting' AND h.status IN ('open', 'claimed')
  ORDER BY t.created_at DESC LIMIT 1;
  IF v_waiting IS NOT NULL THEN
    RETURN v_waiting;
  END IF;

  PERFORM public.shift_quest__cap(p_member, 'help');
  INSERT INTO public.shift_quest_help_requests (member_id, project_id, instance_id, summary, visibility, source, created_at, updated_at)
  VALUES (p_member, public.shift_quest__current_project(v_member), p_instance, v_summary, 'mentors', 'student', p_now, p_now)
  RETURNING id INTO v_help;
  INSERT INTO public.shift_quest_talk_requests (help_id, member_id, kind, created_at)
  VALUES (v_help, p_member, p_kind, p_now)
  RETURNING id INTO v_id;

  -- The staff card: the bot adds the reviewer role's ping and the "ไปเลย" button at send time.
  PERFORM public.shift_quest__post('talk:' || v_id, 'staff', 'talk_request',
    jsonb_build_object('member_id', p_member, 'help_id', v_help, 'talk_id', v_id, 'kind', p_kind, 'summary', v_summary));
  PERFORM public.shift_quest__audit(p_member, 'talk_ask', 'talk', v_id);
  RETURN v_id;
END;
$$;

/**
 * A mentor's "ไปเลย" at p_now (the caller's role is checked by
 * shift_quest_talk_answer). The first answer wins; see the header.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__talk_answer(p_staff uuid, p_talk uuid, p_room text, p_now timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.shift_quest_talk_requests;
  v_help public.shift_quest_help_requests;
  v_first boolean := false;
BEGIN
  IF p_room IS NULL OR p_room !~ '^[0-9]{5,25}$' THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  SELECT * INTO v_row FROM public.shift_quest_talk_requests WHERE id = p_talk FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    PERFORM public.shift_quest__fail('not_found');
  END IF;
  IF v_row.status <> 'answered' THEN
    SELECT * INTO v_help FROM public.shift_quest_help_requests WHERE id = v_row.help_id FOR NO KEY UPDATE;
    IF v_help.status NOT IN ('open', 'claimed') OR v_row.created_at < p_now - interval '3 hours' THEN
      PERFORM public.shift_quest__fail('talk_over');
    END IF;
    UPDATE public.shift_quest_talk_requests
    SET status = 'answered', answered_by = p_staff, answered_at = p_now, room_channel_id = p_room
    WHERE id = p_talk
    RETURNING * INTO v_row;
    UPDATE public.shift_quest_help_requests
    SET status = 'claimed', claimed_by = p_staff, updated_at = p_now
    WHERE id = v_row.help_id AND status = 'open';
    -- peer_member_id: the claim resolves it to the mentor's Discord id, shown on the post (never pinged).
    PERFORM public.shift_quest__post('talk_answered:' || p_talk, 'help', 'talk_answered',
      jsonb_build_object('member_id', v_row.member_id, 'peer_member_id', p_staff, 'talk_id', p_talk,
                         'kind', v_row.kind, 'room_channel_id', p_room));
    PERFORM public.shift_quest__audit(p_staff, 'talk_answer', 'talk', p_talk);
    v_first := true;
  END IF;
  RETURN jsonb_build_object(
    'first', v_first,
    'room_channel_id', v_row.room_channel_id,
    'answered_by_user_id', (SELECT discord_user_id FROM public.shift_quest_members WHERE id = v_row.answered_by),
    'answered_at', floor(extract(epoch FROM v_row.answered_at))::bigint
  );
END;
$$;

/** The last 7 days before p_now: requests, answers, misses and the median minutes to "ไปเลย". Counts only. */
CREATE OR REPLACE FUNCTION public.shift_quest__talk_week(p_now timestamptz)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'asked', count(*),
    'answered', count(*) FILTER (WHERE t.answered_at IS NOT NULL),
    'answered_late', count(*) FILTER (WHERE t.answered_at IS NOT NULL AND t.missed_at IS NOT NULL),
    'missed', count(*) FILTER (WHERE t.answered_at IS NULL AND public.shift_quest__talk_status(t, p_now) = 'missed'),
    'waiting', count(*) FILTER (WHERE public.shift_quest__talk_status(t, p_now) = 'waiting'),
    'median_minutes', round((percentile_cont(0.5) WITHIN GROUP (
      ORDER BY extract(epoch FROM t.answered_at - t.created_at) / 60
    ) FILTER (WHERE t.answered_at IS NOT NULL))::numeric, 1)
  )
  FROM public.shift_quest_talk_requests t
  WHERE t.created_at > p_now - interval '7 days' AND t.created_at <= p_now;
$$;

-- ---------------------------------------------------------------------------
-- The website's
-- ---------------------------------------------------------------------------

/** The caller's state for the island; null when the switch is off or the caller is staff. */
CREATE OR REPLACE FUNCTION public.shift_quest_talk_state(p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
BEGIN
  -- Staff (who may never have run /start) never ask: nothing to show.
  IF cardinality(v_member.roles) > 0 THEN
    RETURN NULL;
  END IF;
  IF v_member.onboarded_at IS NULL THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  RETURN public.shift_quest__talk_state(v_member.id, now());
END;
$$;

/** "คุยกับพี่": files the caller's talk request (see the header) and returns the state. */
CREATE OR REPLACE FUNCTION public.shift_quest_talk_ask(p_actor text, p_kind text, p_summary text, p_instance uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.shift_quest_members := public.shift_quest__member(p_actor);
BEGIN
  IF cardinality(v_member.roles) > 0 THEN
    PERFORM public.shift_quest__fail('not_allowed');
  END IF;
  IF v_member.onboarded_at IS NULL THEN
    PERFORM public.shift_quest__fail('not_started');
  END IF;
  -- The answer is a public post that mentions the student: consent first, as for a community help request.
  IF NOT public.shift_quest__consent_ok(v_member.id) THEN
    PERFORM public.shift_quest__fail('help_consent');
  END IF;
  PERFORM public.shift_quest__talk_ask(v_member.id, p_kind, p_summary, p_instance, now());
  RETURN public.shift_quest__talk_state(v_member.id, now());
END;
$$;

-- ---------------------------------------------------------------------------
-- The bot's
-- ---------------------------------------------------------------------------

/** "ไปเลย": a reviewer or admin answers a talk request in the given work room. */
CREATE OR REPLACE FUNCTION public.shift_quest_talk_answer(p_actor text, p_talk uuid, p_room text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me public.shift_quest_members := public.shift_quest__staff(p_actor, ARRAY['reviewer', 'admin']);
BEGIN
  RETURN public.shift_quest__talk_answer(v_me.id, p_talk, p_room, now());
END;
$$;

/** Every minute: marks requests nobody answered within the wait (see the header). */
CREATE OR REPLACE FUNCTION public.shift_quest_talk_sweep()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.shift_quest__talk_sweep(now()); $$;

/** The help channel post's read at send time: the room, the kind, and the team's ids only while it shows its name. */
CREATE OR REPLACE FUNCTION public.shift_quest_talk_post(p_talk uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.shift_quest_talk_requests;
  v_project uuid;
BEGIN
  SELECT * INTO v_row FROM public.shift_quest_talk_requests WHERE id = p_talk;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT h.project_id INTO v_project FROM public.shift_quest_help_requests h WHERE h.id = v_row.help_id;
  RETURN jsonb_build_object(
    'kind', v_row.kind,
    'room_channel_id', v_row.room_channel_id,
    'team_user_ids', CASE WHEN v_project IS NOT NULL AND public.shift_quest__name_visible(v_project) THEN COALESCE((
      SELECT jsonb_agg(m.discord_user_id ORDER BY m.discord_user_id)
      FROM public.shift_quest_project_members pm
      JOIN public.shift_quest_members m ON m.id = pm.member_id
      WHERE pm.project_id = v_project AND pm.status = 'active' AND pm.member_id <> v_row.member_id
        AND m.erased_at IS NULL AND m.discord_user_id IS NOT NULL
    ), '[]'::jsonb) ELSE '[]'::jsonb END
  );
END;
$$;

/** /admin talk: the hours (both or neither), the switch, the week and the 10 newest requests with who answered and when. */
CREATE OR REPLACE FUNCTION public.shift_quest_admin_talk(p_actor text, p_from text, p_to text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me public.shift_quest_members := public.shift_quest__staff(p_actor, ARRAY['admin']);
  v_from text := public.shift_quest__trim(p_from);
  v_to text := public.shift_quest__trim(p_to);
  s public.shift_quest_settings;
BEGIN
  IF (v_from IS NULL) <> (v_to IS NULL) THEN
    PERFORM public.shift_quest__fail('bad_input');
  END IF;
  IF v_from IS NOT NULL THEN
    IF v_from !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' OR v_to !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       OR v_from::time >= v_to::time OR v_from::time < time '08:00' OR v_to::time > time '23:00' THEN
      PERFORM public.shift_quest__fail('bad_input');
    END IF;
    PERFORM 1 FROM public.shift_quest_settings WHERE id FOR NO KEY UPDATE;
    UPDATE public.shift_quest_settings
    SET talk_from = v_from::time, talk_to = v_to::time, updated_by = v_me.id, updated_at = now()
    WHERE id;
    PERFORM public.shift_quest__audit(v_me.id, 'settings_talk_hours', 'settings', NULL);
  END IF;
  s := public.shift_quest__settings();
  RETURN jsonb_build_object(
    'enabled', s.talk_enabled,
    'from', to_char(s.talk_from, 'HH24:MI'),
    'to', to_char(s.talk_to, 'HH24:MI'),
    'open', public.shift_quest__talk_open(now()),
    'wait_minutes', (extract(epoch FROM public.shift_quest__talk_wait()) / 60)::integer,
    'week', public.shift_quest__talk_week(now()),
    'recent', COALESCE((
      SELECT jsonb_agg(r.item ORDER BY r.created_at DESC)
      FROM (
        SELECT t.created_at, jsonb_build_object(
          'asked_at', floor(extract(epoch FROM t.created_at))::bigint,
          'kind', t.kind,
          'status', public.shift_quest__talk_status(t, now()),
          'answered_at', CASE WHEN t.answered_at IS NULL THEN NULL ELSE floor(extract(epoch FROM t.answered_at))::bigint END,
          'minutes', CASE WHEN t.answered_at IS NULL THEN NULL
            ELSE round((extract(epoch FROM t.answered_at - t.created_at) / 60)::numeric, 1) END,
          'student_user_id', sm.discord_user_id,
          'answered_by_user_id', am.discord_user_id
        ) AS item
        FROM public.shift_quest_talk_requests t
        JOIN public.shift_quest_members sm ON sm.id = t.member_id
        LEFT JOIN public.shift_quest_members am ON am.id = t.answered_by
        ORDER BY t.created_at DESC
        LIMIT 10
      ) r
    ), '[]'::jsonb)
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- The switch and the admin status
-- ---------------------------------------------------------------------------

/**
 * 20261130140000's body ('squads', 'campfire_call', 'campfire_call_ping',
 * 'away', 'update_round'), plus 'talk' (20261201220000). No blockers. Reached
 * through shift_quest_admin_set's ELSE branch, which audits 'settings_<key>'.
 */
CREATE OR REPLACE FUNCTION public.shift_quest__set_feature(p_key text, p_on boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_key = 'squads' THEN
    UPDATE public.shift_quest_settings SET squads_enabled = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  IF p_key = 'campfire_call' THEN
    UPDATE public.shift_quest_settings SET campfire_call_enabled = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  IF p_key = 'campfire_call_ping' THEN
    UPDATE public.shift_quest_settings SET campfire_call_ping = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  -- 20261121090000_shift_quest_away: the come-back DM and the return card.
  IF p_key = 'away' THEN
    UPDATE public.shift_quest_settings SET away_enabled = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  -- 20261130140000_shift_quest_update_round: booking on the island and the bot's round.
  IF p_key = 'update_round' THEN
    UPDATE public.shift_quest_settings SET update_round_enabled = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  -- 20261201220000_shift_quest_talk: "คุยกับพี่" on the island.
  IF p_key = 'talk' THEN
    UPDATE public.shift_quest_settings SET talk_enabled = COALESCE(p_on, false) WHERE id;
    RETURN true;
  END IF;
  RETURN false;
END;
$$;

/** 20261130140000_shift_quest_update_round's body, plus talk_enabled, talk_from, talk_to and the talk week (20261201220000). */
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
      'review_overdue_hour', s.review_overdue_hour,
      -- 20261130140000_shift_quest_update_round: booking on the island and the bot's round.
      'update_round_enabled', s.update_round_enabled,
      'update_round_time', to_char(s.update_round_time, 'HH24:MI'),
      -- 20261201220000_shift_quest_talk: "คุยกับพี่" and its hours.
      'talk_enabled', s.talk_enabled,
      'talk_from', to_char(s.talk_from, 'HH24:MI'),
      'talk_to', to_char(s.talk_to, 'HH24:MI')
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
    'data_requests_open', (SELECT count(*) FROM public.shift_quest_data_requests WHERE status = 'open'),
    -- 20261201220000_shift_quest_talk: the last 7 days of "คุยกับพี่", counts only.
    'talk', public.shift_quest__talk_week(now())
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
  public.shift_quest__talk_wait(),
  public.shift_quest__talk_open(timestamptz),
  public.shift_quest__talk_status(public.shift_quest_talk_requests, timestamptz),
  public.shift_quest__talk_state(uuid, timestamptz),
  public.shift_quest__talk_sweep(timestamptz),
  public.shift_quest__talk_ask(uuid, text, text, uuid, timestamptz),
  public.shift_quest__talk_answer(uuid, uuid, text, timestamptz),
  public.shift_quest__talk_week(timestamptz)
FROM PUBLIC, anon, authenticated, service_role, shift_quest_bot;

-- The website's only: the state and the ask.
REVOKE ALL ON FUNCTION
  public.shift_quest_talk_state(text),
  public.shift_quest_talk_ask(text, text, text, uuid)
FROM PUBLIC, anon, authenticated, shift_quest_bot;
GRANT EXECUTE ON FUNCTION
  public.shift_quest_talk_state(text),
  public.shift_quest_talk_ask(text, text, text, uuid)
TO service_role;

-- The bot's only: the answer, the sweep, the post's read and the admin view.
REVOKE ALL ON FUNCTION
  public.shift_quest_talk_answer(text, uuid, text),
  public.shift_quest_talk_sweep(),
  public.shift_quest_talk_post(uuid),
  public.shift_quest_admin_talk(text, text, text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.shift_quest_talk_answer(text, uuid, text),
  public.shift_quest_talk_sweep(),
  public.shift_quest_talk_post(uuid),
  public.shift_quest_admin_talk(text, text, text)
TO service_role, shift_quest_bot;

-- shift_quest__set_feature and shift_quest_admin_status keep the grants they
-- already have: CREATE OR REPLACE leaves them as they are.

-- Skipped where the web role does not exist (it is made by 20261111090900_shift_quests_board).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shift_quest_web') THEN
    REVOKE ALL ON TABLE public.shift_quest_talk_requests FROM shift_quest_web;
    REVOKE ALL ON FUNCTION
      public.shift_quest__talk_wait(),
      public.shift_quest__talk_open(timestamptz),
      public.shift_quest__talk_status(public.shift_quest_talk_requests, timestamptz),
      public.shift_quest__talk_state(uuid, timestamptz),
      public.shift_quest__talk_sweep(timestamptz),
      public.shift_quest__talk_ask(uuid, text, text, uuid, timestamptz),
      public.shift_quest__talk_answer(uuid, uuid, text, timestamptz),
      public.shift_quest__talk_week(timestamptz),
      public.shift_quest_talk_answer(text, uuid, text),
      public.shift_quest_talk_sweep(),
      public.shift_quest_talk_post(uuid),
      public.shift_quest_admin_talk(text, text, text)
    FROM shift_quest_web;
    GRANT EXECUTE ON FUNCTION
      public.shift_quest_talk_state(text),
      public.shift_quest_talk_ask(text, text, text, uuid)
    TO shift_quest_web;
  END IF;
END;
$$;
