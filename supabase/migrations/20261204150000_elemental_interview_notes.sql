-- Elemental: the interview button (📝 บันทึกการคุย) in each team channel.
--
-- NOT APPLIED. Needs Big's go and a `supabase db push` by the release lead.
-- The bot only shows the button with ELEMENTAL_INTERVIEW_BUTTON=on.
--
-- A team logs one conversation from Discord; the bot writes it as a sticky in
-- the team board's คุยกับคนจริง column. The canvas writer only writes notes
-- whose id SQL can resolve (elemental__note_ref), so interviews need a row:
--   1. elemental_interview_entries: one row per logged interview (no names:
--      the bot and SQL refuse contacts in every field, as /tester does).
--   2. elemental_bot_interview_add: /tester's channel and member checks, the
--      same text checks (elemental__tester_text), a 2-minute repeat guard.
--   3. elemental__note_ref: one more branch, kind 'interview', source
--      'interview'. The zone is the frame's customData.zone = 'interview'
--      (canvas_target matches zone = kind). Not an "entry" for canvas status:
--      like lesson notes, no canvas_status and no sweep.
-- Additive and idempotent: a new table, a new function, and a CREATE OR
-- REPLACE of a helper with the same signature and the same first branches.

CREATE TABLE IF NOT EXISTS public.elemental_interview_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition text NOT NULL REFERENCES public.elemental_editions (key),
  team_id uuid NOT NULL REFERENCES public.elemental_teams (id) ON DELETE CASCADE,
  logger_discord_id text NOT NULL CHECK (public.elemental__is_snowflake(logger_discord_id)),
  who text NOT NULL CHECK (char_length(who) <= 80),
  last_time text NOT NULL CHECK (char_length(last_time) <= 200),
  current_fix text NULL CHECK (current_fix IS NULL OR char_length(current_fix) <= 200),
  cost text NULL CHECK (cost IS NULL OR char_length(cost) <= 200),
  quote text NULL CHECK (quote IS NULL OR char_length(quote) <= 200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS elemental_interview_entries_team_idx
  ON public.elemental_interview_entries (team_id, created_at DESC);

ALTER TABLE public.elemental_interview_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.elemental_interview_entries FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT ALL ON TABLE public.elemental_interview_entries TO service_role;
DROP POLICY IF EXISTS "admins read elemental_interview_entries" ON public.elemental_interview_entries;
CREATE POLICY "admins read elemental_interview_entries" ON public.elemental_interview_entries FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

/**
 * The interview button's form, in a team channel, by a student of that team
 * (the same rule as /tester). who and last_time are required; who is at most
 * 80 characters, the rest at most 200; no contacts in any field. The same
 * interview from the same person within 2 minutes returns the first one
 * (repeated = true), so a retried submit never logs twice.
 *
 * Returns {id, team_id, slot, repeated, canvas_linked, board_id, frame_id}.
 * Errors: not_team_channel, not_team_member, missing_field, too_long, pii
 * (DETAIL: the bot's field name: who, last, fix, cost, quote).
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_interview_add(
  p_guild_id text, p_channel_id text, p_logger text,
  p_who text, p_last text, p_fix text DEFAULT NULL, p_cost text DEFAULT NULL, p_quote text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_logger text := public.elemental__user(p_logger);
  v_team public.elemental_teams := public.elemental__team_by_channel(v_settings.edition, p_channel_id);
  v_who text := public.elemental__tester_text('who', p_who, 80, true);
  v_last text := public.elemental__tester_text('last', p_last, 200, true);
  v_fix text := public.elemental__tester_text('fix', p_fix, 200, false);
  v_cost text := public.elemental__tester_text('cost', p_cost, 200, false);
  v_quote text := public.elemental__tester_text('quote', p_quote, 200, false);
  v_entry public.elemental_interview_entries;
  v_link public.elemental_canvas_links;
  v_repeated boolean := false;
BEGIN
  IF (public.elemental__member(v_settings.edition, v_logger)).team_id IS DISTINCT FROM v_team.id THEN
    PERFORM public.elemental__fail('not_team_member');
  END IF;

  SELECT * INTO v_entry FROM public.elemental_interview_entries
  WHERE team_id = v_team.id AND logger_discord_id = v_logger
    AND created_at > now() - interval '2 minutes'
    AND who = v_who AND last_time = v_last
    AND current_fix IS NOT DISTINCT FROM v_fix AND cost IS NOT DISTINCT FROM v_cost
    AND quote IS NOT DISTINCT FROM v_quote
  ORDER BY created_at DESC LIMIT 1;
  IF FOUND THEN
    v_repeated := true;
  ELSE
    INSERT INTO public.elemental_interview_entries
      (edition, team_id, logger_discord_id, who, last_time, current_fix, cost, quote)
    VALUES (v_settings.edition, v_team.id, v_logger, v_who, v_last, v_fix, v_cost, v_quote)
    RETURNING * INTO v_entry;
    PERFORM public.elemental__audit(v_settings.edition, v_logger, 'interview_add', v_entry.id::text,
      jsonb_build_object('team_id', v_team.id));
  END IF;

  SELECT * INTO v_link FROM public.elemental_canvas_links WHERE team_id = v_team.id;
  RETURN jsonb_build_object(
    'id', v_entry.id,
    'team_id', v_team.id,
    'slot', v_team.slot,
    'repeated', v_repeated,
    'canvas_linked', v_link.team_id IS NOT NULL,
    'board_id', v_link.board_id,
    'frame_id', v_link.frame_id);
END;
$$;

/**
 * What a canvas note shows, by the id the bot holds: a tester entry ('test'
 * note from /tester), an interview ('interview' note from the interview
 * button), a lesson answer ('reference' with source 'lesson', for E21), or a
 * team id ('ship' note: the team's hand-in link). Raises el:entry_not_found
 * when the id is none of them in this edition.
 */
CREATE OR REPLACE FUNCTION public.elemental__note_ref(
  p_edition text, p_id uuid,
  OUT kind text, OUT source text, OUT team_id uuid, OUT is_entry boolean,
  OUT removed boolean, OUT canvas_status text, OUT fields jsonb)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_entry public.elemental_tester_entries;
  v_interview public.elemental_interview_entries;
  v_lesson public.elemental_lesson_progress;
  v_team public.elemental_teams;
  v_due timestamptz;
BEGIN
  SELECT * INTO v_entry FROM public.elemental_tester_entries e WHERE e.id = p_id AND e.edition = p_edition;
  IF FOUND THEN
    kind := 'test'; source := 'tester'; team_id := v_entry.team_id; is_entry := true;
    removed := v_entry.removed_at IS NOT NULL; canvas_status := v_entry.canvas_status;
    fields := jsonb_build_object('who', v_entry.who, 'tried', v_entry.tried, 'quote', v_entry.quote, 'changed', v_entry.changed);
    RETURN;
  END IF;
  SELECT * INTO v_interview FROM public.elemental_interview_entries i WHERE i.id = p_id AND i.edition = p_edition;
  IF FOUND THEN
    kind := 'interview'; source := 'interview'; team_id := v_interview.team_id; is_entry := false;
    removed := false; canvas_status := NULL;
    -- The bot's field names (bot/src/elemental/copy/interview.ts), so the note is built from them.
    fields := jsonb_build_object('who', v_interview.who, 'last', v_interview.last_time, 'fix', v_interview.current_fix,
                                 'cost', v_interview.cost, 'quote', v_interview.quote);
    RETURN;
  END IF;
  SELECT * INTO v_lesson FROM public.elemental_lesson_progress p
  WHERE p.id = p_id AND p.edition = p_edition AND p.team_id IS NOT NULL;
  IF FOUND THEN
    kind := 'reference'; source := 'lesson'; team_id := v_lesson.team_id; is_entry := false;
    removed := false; canvas_status := NULL;
    fields := jsonb_build_object('lesson_id', v_lesson.lesson_id, 'part', v_lesson.part, 'answer', v_lesson.answer);
    RETURN;
  END IF;
  SELECT * INTO v_team FROM public.elemental_teams t WHERE t.id = p_id AND t.edition = p_edition AND t.handin_url IS NOT NULL;
  IF FOUND THEN
    SELECT handin_due_at INTO v_due FROM public.elemental_editions WHERE key = p_edition;
    kind := 'ship'; source := 'handin'; team_id := v_team.id; is_entry := false;
    removed := false; canvas_status := NULL;
    fields := jsonb_build_object('url', v_team.handin_url, 'at', v_team.handin_at,
                                 'late', coalesce(v_team.handin_at > v_due, false));
    RETURN;
  END IF;
  PERFORM public.elemental__fail('entry_not_found');
END;
$$;

-- Grants: the earlier files' loop, repeated (functions: nothing for PUBLIC,
-- anon or authenticated; helpers for no one; elemental_* for service_role;
-- elemental_bot_* also for elemental_bot).
DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'elemental\_%'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, elemental_bot', fn.sig);
    IF fn.proname LIKE 'elemental\_\_%' THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM service_role', fn.sig);
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn.sig);
    END IF;
    IF fn.proname LIKE 'elemental\_bot\_%' AND fn.proname NOT LIKE 'elemental\_bot\_\_%' THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO elemental_bot', fn.sig);
    END IF;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.elemental__elements() TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental__is_snowflake(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental__valid_schedule(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental__valid_card_override(jsonb) TO service_role;
