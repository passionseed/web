-- Elemental: Demo Day guest sign-ups (HAC-121, Big, 2026-12-07).
--
-- Guests (press, NGOs, sponsors, partners, judges, CSII, teachers, parents) sign up at
-- /hackathon/elemental/demo-day/guest so staff can print name tags and stickers for
-- Sat 12 Dec 2026. Staff read the list at /admin/hackathon/guests and export the tag CSV.
--
-- Only what the form asks: name for the tag, organisation, guest type, email or phone,
-- the names of people coming along, the photo choice and one optional line. No student data.
--
-- Same rules as every elemental_* table (supabase/tests/elemental/core/security.test.sql):
-- RLS on, no grants to anon, authenticated or elemental_bot, an admin-only SELECT policy.
-- A signed-out visitor can never read the list: the form posts through a server action
-- that inserts with the service role after validating, and the admin pages read with the
-- service role after requireAdmin.
--
-- One sign-up per contact: a second sign-up works only with a different email AND a
-- different phone (each is unique on its own, per event).
--
-- Retention: delete the rows after the event (staff run by hand):
--   delete from public.elemental_demo_day_guests where event_slug = 'elemental-2026';
--
-- Additive and idempotent: CREATE TABLE / INDEX IF NOT EXISTS, RLS enable is a no-op when on.

create table if not exists public.elemental_demo_day_guests (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null default 'elemental-2026',
  full_name text not null check (char_length(full_name) between 1 and 80),
  organisation text check (organisation is null or char_length(organisation) <= 100),
  guest_type text not null check (guest_type in (
    'press', 'ngo', 'sponsor', 'partner', 'judge', 'university', 'school', 'family', 'other'
  )),
  email text check (email is null or (char_length(email) <= 120 and email = lower(email))),
  phone text check (phone is null or phone ~ '^[0-9]{9,15}$'),
  companions text[] not null default '{}' check (cardinality(companions) <= 9),
  photo_ok boolean not null default false,
  wish text check (wish is null or char_length(wish) <= 300),
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  constraint elemental_demo_day_guests_has_contact check (email is not null or phone is not null)
);

create unique index if not exists elemental_demo_day_guests_email_idx
  on public.elemental_demo_day_guests (event_slug, email) where email is not null;
create unique index if not exists elemental_demo_day_guests_phone_idx
  on public.elemental_demo_day_guests (event_slug, phone) where phone is not null;
create index if not exists elemental_demo_day_guests_event_idx
  on public.elemental_demo_day_guests (event_slug, created_at);

alter table public.elemental_demo_day_guests enable row level security;

revoke all on table public.elemental_demo_day_guests from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_demo_day_guests to service_role;

drop policy if exists "admins read elemental_demo_day_guests" on public.elemental_demo_day_guests;
create policy "admins read elemental_demo_day_guests" on public.elemental_demo_day_guests for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.elemental_demo_day_guests is
  'Elemental Demo Day guest sign-ups for name tags. Service role only (RLS on, no grants, admin-only SELECT policy). Delete after the event.';
