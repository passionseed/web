-- HAC-120: Elemental speaker sessions, the links staff fill in and who opened them.
--
-- elemental_session_links: staff's saved links per session (the seed lives in
--   lib/elemental/web/sessions.ts). Written by the web's service role from
--   /admin/hackathon/elemental/sessions after a server-side admin check.
-- elemental_session_views: one row per signed-in student per link and source
--   (opens counted on it), or per daily-rotating anonymous visitor hash when
--   signed out. Written only through elemental_session_view_record by the
--   web's service role (the /go/el tracked redirect). No raw IP, no user agent.
--
-- Read: admins only (user_roles.role = 'admin'). Students never read either
-- table. Additive and idempotent; nothing here touches an existing table.

CREATE TABLE IF NOT EXISTS public.elemental_session_links (
  session_id text PRIMARY KEY CHECK (session_id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  speaker text CHECK (speaker IS NULL OR char_length(speaker) <= 120),
  full_url text CHECK (full_url IS NULL OR (full_url ~ '^https://' AND char_length(full_url) <= 500)),
  shorts_url text CHECK (shorts_url IS NULL OR (shorts_url ~ '^https://' AND char_length(shorts_url) <= 500)),
  -- [{ "title": text, "url": text }], or NULL to keep the seed's clips.
  clips jsonb CHECK (clips IS NULL OR (jsonb_typeof(clips) = 'array' AND jsonb_array_length(clips) <= 20)),
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.elemental_session_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.elemental_session_links FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.elemental_session_links TO service_role;

DROP POLICY IF EXISTS elemental_session_links_admin_read ON public.elemental_session_links;
CREATE POLICY elemental_session_links_admin_read ON public.elemental_session_links
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'));

CREATE TABLE IF NOT EXISTS public.elemental_session_views (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id text NOT NULL CHECK (session_id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  link_key text NOT NULL CHECK (link_key ~ '^(full|shorts|clip-[1-9][0-9]?)$'),
  link_kind text NOT NULL CHECK (link_kind IN ('full', 'clip', 'shorts')),
  source text NOT NULL CHECK (source IN ('island', 'calendar', 'discord', 'link')),
  -- The URL the redirect sent to, so a later edit of the session's links does not blur the study.
  target_url text NOT NULL CHECK (char_length(target_url) <= 500),
  user_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  team_id uuid,
  edition text,
  -- Signed out only: sha256 of (Bangkok day, IP, user agent, server secret). Rotates daily.
  visitor_hash text CHECK (visitor_hash IS NULL OR char_length(visitor_hash) = 64),
  opens integer NOT NULL DEFAULT 1 CHECK (opens >= 1),
  first_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR visitor_hash IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS elemental_session_views_user_uq
  ON public.elemental_session_views (user_id, session_id, link_key, source) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS elemental_session_views_anon_uq
  ON public.elemental_session_views (visitor_hash, session_id, link_key, source) WHERE user_id IS NULL;
CREATE INDEX IF NOT EXISTS elemental_session_views_session_idx
  ON public.elemental_session_views (session_id, link_key);

ALTER TABLE public.elemental_session_views ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.elemental_session_views FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.elemental_session_views TO service_role;

DROP POLICY IF EXISTS elemental_session_views_admin_read ON public.elemental_session_views;
CREATE POLICY elemental_session_views_admin_read ON public.elemental_session_views
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'));

-- One open: insert, or bump opens on the existing row. A repeat within 30
-- seconds (a double tap, a link preview fetch) is not counted again.
CREATE OR REPLACE FUNCTION public.elemental_session_view_record(
  p_session_id text,
  p_link_key text,
  p_link_kind text,
  p_source text,
  p_target_url text,
  p_user_id uuid,
  p_team_id uuid,
  p_edition text,
  p_visitor_hash text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_user_id IS NOT NULL THEN
    INSERT INTO public.elemental_session_views AS v
      (session_id, link_key, link_kind, source, target_url, user_id, team_id, edition)
    VALUES (p_session_id, p_link_key, p_link_kind, p_source, p_target_url, p_user_id, p_team_id, p_edition)
    ON CONFLICT (user_id, session_id, link_key, source) WHERE user_id IS NOT NULL
    DO UPDATE SET
      opens = v.opens + CASE WHEN v.last_at < now() - interval '30 seconds' THEN 1 ELSE 0 END,
      -- Moves only when the open counts, so repeat hits can't keep sliding the 30-second window (Grok review).
      last_at = CASE WHEN v.last_at < now() - interval '30 seconds' THEN now() ELSE v.last_at END,
      target_url = EXCLUDED.target_url,
      team_id = COALESCE(EXCLUDED.team_id, v.team_id);
  ELSE
    IF p_visitor_hash IS NULL THEN
      RETURN;
    END IF;
    INSERT INTO public.elemental_session_views AS v
      (session_id, link_key, link_kind, source, target_url, visitor_hash)
    VALUES (p_session_id, p_link_key, p_link_kind, p_source, p_target_url, p_visitor_hash)
    ON CONFLICT (visitor_hash, session_id, link_key, source) WHERE user_id IS NULL
    DO UPDATE SET
      opens = v.opens + CASE WHEN v.last_at < now() - interval '30 seconds' THEN 1 ELSE 0 END,
      -- Moves only when the open counts, so repeat hits can't keep sliding the 30-second window (Grok review).
      last_at = CASE WHEN v.last_at < now() - interval '30 seconds' THEN now() ELSE v.last_at END,
      target_url = EXCLUDED.target_url;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.elemental_session_view_record(text, text, text, text, text, uuid, uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.elemental_session_view_record(text, text, text, text, text, uuid, uuid, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.elemental_session_view_record(text, text, text, text, text, uuid, uuid, text, text) TO service_role;
