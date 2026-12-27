-- One mentor talk at a time per team (was two). A team may hold one talk that
-- has not ended yet, pending or accepted; it books the next after that one is
-- over or cancelled. Teams that already hold two keep both: this only stops
-- new bookings. Read by the door (can_book, open_limit) and by the booking
-- itself (team_limit), on the web and in Discord's /mentor.
CREATE OR REPLACE FUNCTION public.elemental__mentor_open_limit()
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT 1;
$$;
