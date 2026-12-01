-- Elemental hackathon (Dec 2026): each team's element, the team's own preference.
--
-- Founder decisions 2026-11-30: the element is the team's soft preference.
-- Any member may set or change it, from the five elements, until the island
-- import on Fri 4 Dec 18:00 (facts.ts teamElementLocksAt; the pay page's API
-- route refuses a member's change after that); then staff only. Staff assign
-- one to every team with none at Fri 18:00, balancing team counts across
-- elements (import-teams.ts --dry-run proposes it). The island import (elemental_import_hackathon_team, next
-- migration) reads it when it first puts the team on the island; after that
-- the island's element changes only through /el team-set-element (it moves the
-- plot, the channel's category and the canvas board), and the import reports
-- any difference for staff. element_set_by records who set it last.
--
-- The column lives on main's hackathon_event_teams, which the sign-up flow
-- owns, so the pay page reads and writes it without touching elemental_*.
-- Nobody reads it from the browser: the pay page goes through a service-role
-- API route keyed by the unguessable pay token, like the rest of the table.
--
-- Prod-first apply (AGENTS.md): additive and idempotent, safe to run twice.

ALTER TABLE public.hackathon_event_teams
  ADD COLUMN IF NOT EXISTS element text NULL,
  ADD COLUMN IF NOT EXISTS element_set_at timestamptz NULL,
  -- 'team' (a member picked it on their page) or 'staff' (override or assignment).
  ADD COLUMN IF NOT EXISTS element_set_by text NULL;

DO $$
BEGIN
  -- The same five keys, in the same order, as public.elemental__elements() and
  -- lib/elemental/core/elements.ts. Written out so a write to this table never
  -- needs EXECUTE on an elemental helper.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hackathon_event_teams_element_check') THEN
    ALTER TABLE public.hackathon_event_teams
      ADD CONSTRAINT hackathon_event_teams_element_check
      CHECK (element IS NULL OR element IN ('water', 'earth', 'air', 'fire', 'aether'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hackathon_event_teams_element_set_by_check') THEN
    ALTER TABLE public.hackathon_event_teams
      ADD CONSTRAINT hackathon_event_teams_element_set_by_check
      CHECK ((element IS NULL) = (element_set_by IS NULL) AND (element_set_by IS NULL OR element_set_by IN ('team', 'staff')));
  END IF;
END;
$$;

/**
 * Sets or changes a hackathon team's element. p_by: 'team' (a member, from
 * their page, only until the lock the API route enforces) or 'staff'; the
 * last one wins. Returns {state: 'set' | 'same', element, set_by, previous}.
 * Errors: el:bad_element, el:bad_actor, el:team_not_found.
 * service_role only (the pay page's API route, staff scripts).
 */
CREATE OR REPLACE FUNCTION public.elemental_set_team_element(p_team_id uuid, p_element text, p_by text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_element text := public.elemental__element(p_element);
  v_team public.hackathon_event_teams;
BEGIN
  IF p_by IS NULL OR p_by NOT IN ('team', 'staff') THEN
    PERFORM public.elemental__fail('bad_actor');
  END IF;
  SELECT * INTO v_team FROM public.hackathon_event_teams WHERE id = p_team_id FOR UPDATE;
  IF NOT FOUND THEN
    PERFORM public.elemental__fail('team_not_found');
  END IF;
  IF v_team.element = v_element THEN
    RETURN jsonb_build_object('state', 'same', 'element', v_team.element, 'set_by', v_team.element_set_by,
      'previous', v_team.element);
  END IF;
  UPDATE public.hackathon_event_teams
  SET element = v_element, element_set_at = now(), element_set_by = p_by
  WHERE id = p_team_id;
  RETURN jsonb_build_object('state', 'set', 'element', v_element, 'set_by', p_by, 'previous', v_team.element);
END;
$$;

-- Grants, as every elemental migration does for its functions: nothing for
-- PUBLIC, anon, authenticated or elemental_bot; service_role only.
REVOKE ALL ON FUNCTION public.elemental_set_team_element(uuid, text, text) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_set_team_element(uuid, text, text) TO service_role;
