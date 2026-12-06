-- A mentor's Google Calendar connection (/hackathon/mentor/dashboard).
-- One row per mentor who pressed "connect": their Google refresh token
-- (encrypted by the web server before it gets here), the calendar the app made
-- for them, and which talks are already in it. Only the web server reads or
-- writes this table, through the service role.
CREATE TABLE IF NOT EXISTS public.mentor_google_calendar (
  mentor_id uuid PRIMARY KEY REFERENCES public.mentor_profiles(id) ON DELETE CASCADE,
  refresh_token_enc text NOT NULL,
  calendar_id text,
  -- booking id -> fingerprint of the event last written for it.
  synced jsonb NOT NULL DEFAULT '{}'::jsonb,
  connected_at timestamptz NOT NULL DEFAULT now(),
  last_synced_at timestamptz
);

ALTER TABLE public.mentor_google_calendar ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mentor_google_calendar FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.mentor_google_calendar TO service_role;

-- Tokens are never readable from a browser: no role but service_role (which
-- bypasses RLS) gets a row.
DROP POLICY IF EXISTS "no direct access to mentor_google_calendar" ON public.mentor_google_calendar;
CREATE POLICY "no direct access to mentor_google_calendar" ON public.mentor_google_calendar
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
