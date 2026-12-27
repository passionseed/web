-- Elemental: a plot label keeps every digit of a 3-digit slot.
--
-- NOT APPLIED yet: apply after the pull request is approved.
--
-- elemental__plot_label used lpad(slot, 2, '0'), and Postgres lpad cuts a
-- longer string down to the length asked for: slot 104 became "10". Every team
-- in slots 100 to 200 got a board titled and labelled with two digits
-- (water-104's board read "water-10"; aether-116, 117 and 119 all read
-- "aether-11"). It now pads to at least two digits and never cuts, the same as
-- plotLabel in lib/elemental/board/contract.ts (padStart).
--
-- Boards already made fix themselves: elemental_bot_board_ensure, which the
-- bot runs for every team on each channel check, renames the board, its frame
-- and the frame's header whenever the label differs.
--
-- Additive and idempotent: one CREATE OR REPLACE of the same function, with
-- the same signature.

CREATE OR REPLACE FUNCTION public.elemental__plot_label(p_element text, p_slot integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_element || '-' || lpad(p_slot::text, greatest(2, length(p_slot::text)), '0');
$$;
