-- Elemental: Demo Day test links (Angpao, 2026-12-09: "1 test link so I can check the whole
-- process; it will also appear at the admin dashboard").
--
-- Staff make a test link on /admin/hackathon/demo-day. Whoever opens it is a made-up test
-- student who goes through the real form, parent link, signature and invitation letter,
-- without a real sign-up, so no count changes. Its answers, signature and letter use the
-- tester's id where a student's registration member id would go, so those columns no
-- longer point at hackathon_event_registration_members (the code checks who is who).
--
-- Same rules as every elemental_* table: RLS on, no grants to anon, authenticated or
-- elemental_bot, an admin-only SELECT policy. Delete test rows after testing:
--   delete from public.elemental_demo_day_rsvps where registration_member_id in (select id from public.elemental_demo_day_testers);
--   delete from public.elemental_demo_day_letters where registration_member_id in (select id from public.elemental_demo_day_testers);
--   delete from public.elemental_demo_day_testers;
--
-- Additive and idempotent.

create table if not exists public.elemental_demo_day_testers (
  id uuid primary key default gen_random_uuid(),
  edition text not null references public.elemental_editions (key),
  full_name text not null check (char_length(full_name) between 1 and 120),
  team_name text not null check (char_length(team_name) between 1 and 120),
  discord_user_id text check (discord_user_id is null or discord_user_id ~ '^[0-9]{17,20}$'),
  created_at timestamptz not null default now(),
  created_by uuid,
  revoked_at timestamptz
);

alter table public.elemental_demo_day_testers enable row level security;
revoke all on table public.elemental_demo_day_testers from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_demo_day_testers to service_role;
drop policy if exists "admins read elemental_demo_day_testers" on public.elemental_demo_day_testers;
create policy "admins read elemental_demo_day_testers" on public.elemental_demo_day_testers for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

-- A tester's id stands where a registration member id would.
alter table public.elemental_demo_day_rsvps drop constraint if exists elemental_demo_day_rsvps_registration_member_id_fkey;
alter table public.elemental_demo_day_letters drop constraint if exists elemental_demo_day_letters_registration_member_id_fkey;
alter table public.elemental_demo_day_guests drop constraint if exists elemental_demo_day_guests_invited_by_member_id_fkey;

comment on table public.elemental_demo_day_testers is
  'Elemental Demo Day test links: made-up test students for checking the whole flow. Service role only. Delete after testing.';
