-- Elemental gallery: "contact this team" requests (Big, 2026-12-17).
--
-- A visitor on /hackathon/elemental/gallery/<id> asks to meet the team behind a project.
-- The request goes to staff, never to the team: staff read it at
-- /admin/hackathon/contacts and make the introduction, because most teams are minors.
--
-- Only what the form asks about the visitor, plus which project it was. No student data:
-- the team name is the public one already shown in the gallery.
--
-- Same rules as every elemental_* table (supabase/tests/elemental/core/security.test.sql):
-- RLS on, no grants to anon, authenticated or elemental_bot, an admin-only SELECT policy.
-- The public form writes through a server action with the service role after validating,
-- and the admin page reads with the service role after requireAdmin.
--
-- project_name and team_name are copies, so a request still reads if the hand-in goes away.
--
-- Additive and idempotent: CREATE TABLE / INDEX IF NOT EXISTS, RLS enable is a no-op when on.

create table if not exists public.elemental_gallery_contacts (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null default 'elemental-2026',
  handin_id uuid references public.hackathon_event_handins (id) on delete set null,
  project_name text not null,
  team_name text,
  full_name text not null check (char_length(full_name) between 1 and 80),
  organisation text check (organisation is null or char_length(organisation) <= 100),
  email text check (email is null or char_length(email) <= 120),
  phone_or_line text check (phone_or_line is null or char_length(phone_or_line) <= 60),
  message text not null check (char_length(message) between 1 and 1000),
  status text not null default 'new' check (status in ('new', 'linked', 'declined')),
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  constraint elemental_gallery_contacts_has_contact check (email is not null or phone_or_line is not null)
);

create index if not exists elemental_gallery_contacts_event_idx
  on public.elemental_gallery_contacts (event_slug, created_at desc);
create index if not exists elemental_gallery_contacts_handin_idx
  on public.elemental_gallery_contacts (handin_id);

alter table public.elemental_gallery_contacts enable row level security;

revoke all on table public.elemental_gallery_contacts from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_gallery_contacts to service_role;

drop policy if exists "admins read elemental_gallery_contacts" on public.elemental_gallery_contacts;
create policy "admins read elemental_gallery_contacts" on public.elemental_gallery_contacts for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.elemental_gallery_contacts is
  'Visitors who asked to meet an Elemental gallery team. Staff make the introduction. Service role only (RLS on, no grants, admin-only SELECT policy).';
