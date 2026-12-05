-- Elemental: plot labels for slots of three digits or more.
--
-- lpad() cuts a string longer than the length it pads to, so slot 104 and slot
-- 106 both became "water-10": two teams' boards had frames with one label.
-- Pad to two digits only when the slot is shorter, as plotLabel() in
-- lib/elemental/board/contract.ts does. Additive and idempotent: it only
-- replaces the helper. Existing frames keep their label until
-- scripts/elemental/board-layout-repair.ts --write relabels them.

CREATE OR REPLACE FUNCTION public.elemental__plot_label(p_element text, p_slot integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_element || '-' || lpad(p_slot::text, greatest(2, length(p_slot::text)), '0');
$$;
