-- Elemental follow-up list: mark students who signed up on the SHIFT High form (Angpao, 2026-12-13).
--
-- /admin/hackathon/elemental/mentoring lists students who asked for follow-up on
-- the Demo Day feedback form. Some students also (or only) left their contact on
-- the SHIFT High form (/shift/high, table shift_high_interest). Staff want both
-- in one list, so a follow-up row can carry that mark and the reason they wrote.
--
-- A student who only signed up for SHIFT High gets a row with wants_mentoring
-- and wants_continue false. Same access rules as before; nothing else changes.
--
-- Additive and idempotent.

alter table public.elemental_demo_day_feedback
  add column if not exists wants_shift_high boolean not null default false,
  add column if not exists shift_high_reason text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'elemental_demo_day_feedback_shift_high_reason_len') then
    alter table public.elemental_demo_day_feedback
      add constraint elemental_demo_day_feedback_shift_high_reason_len
      check (shift_high_reason is null or char_length(shift_high_reason) <= 1000);
  end if;
end $$;
