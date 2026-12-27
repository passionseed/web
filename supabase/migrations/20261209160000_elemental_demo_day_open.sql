-- Elemental: the Demo Day form opens for real students only when staff say so (Angpao,
-- 2026-12-09: nothing reaches students until he says). A switch on /admin/hackathon/demo-day,
-- closed by default. Additive and idempotent.
alter table public.elemental_demo_day_letter_settings add column if not exists students_open boolean not null default false;
