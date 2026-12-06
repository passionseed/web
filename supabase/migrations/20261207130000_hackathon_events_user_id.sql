-- HAC-117: hackathon_events (UI events, the Elemental funnel) stored no person
-- for signed-in Elemental students: participant_id points at the old SHIFT
-- hackathon login, which they never have. The track-event route now also
-- stores the signed-in PassionSeed account, set on the server from the
-- session, never from the request body. Nullable: anonymous visitors stay
-- anonymous. Additive and idempotent.

ALTER TABLE public.hackathon_events
  ADD COLUMN IF NOT EXISTS user_id uuid NULL REFERENCES auth.users (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS hackathon_events_user_id_idx
  ON public.hackathon_events (user_id, created_at)
  WHERE user_id IS NOT NULL;

-- Anyone may still insert an event, but only as themselves: user_id is NULL
-- or the caller's own account, so a browser can't attribute events to
-- someone else through the public API.
DROP POLICY IF EXISTS "Anyone can insert hackathon events" ON public.hackathon_events;
CREATE POLICY "Anyone can insert hackathon events"
  ON public.hackathon_events FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());
