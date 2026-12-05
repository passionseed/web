-- Elemental: island project names may be 2 characters (was 3).
--
-- Web teams named with 2 characters (for example "PG") were refused by every
-- web team sync (state bad_name), so they never got an island team or a team
-- channel. Big decided 2026-12-05 to accept 2 to 60 characters for everyone.
-- Same function as in 20261201230000_elemental_core.sql; only the minimum
-- changes. CREATE OR REPLACE keeps its grants. Idempotent.

/** A project name: spaces collapsed, 2 to 60 characters, no contacts. */
CREATE OR REPLACE FUNCTION public.elemental__project_name(p_name text)
RETURNS text
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v text := btrim(regexp_replace(coalesce(p_name, ''), '[[:space:]]+', ' ', 'g'));
BEGIN
  IF char_length(v) < 2 OR char_length(v) > 60 THEN
    PERFORM public.elemental__fail('bad_project_name');
  END IF;
  PERFORM public.elemental__refuse_pii('project_name', v);
  RETURN v;
END;
$$;
