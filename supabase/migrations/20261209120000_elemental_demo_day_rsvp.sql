-- Elemental: Demo Day RSVP for invited teams (Angpao, 2026-12-09).
--
-- Every student on an invited team answers before Thu 10 Dec 21:00: coming or not; if
-- coming, a parent's consent signed by hand (strokes drawn on a pad, never an uploaded
-- image), guests they invite, and whether they need PassionSeed's invitation letter for
-- school. Design: docs/superpowers/specs/2026-12-09-elemental-demo-day-rsvp-design.md.
--
-- Same rules as every elemental_* table (supabase/tests/elemental/core/security.test.sql):
-- RLS on, no grants to anon, authenticated or elemental_bot, an admin-only SELECT policy.
-- The student page, the parent page and the admin page read and write with the service
-- role after checking who is asking.
--
-- Retention: signatures (rows and images) are deleted after 31 Mar 2027 (staff run by hand):
--   delete from public.elemental_demo_day_rsvps where edition = 'elemental-2026';
--   and empty the bucket hackathon-demo-day-signatures.
--
-- Additive and idempotent.

-- Which island teams are invited. Staff add and revoke on /admin/hackathon/demo-day.
create table if not exists public.elemental_demo_day_invites (
  id uuid primary key default gen_random_uuid(),
  edition text not null references public.elemental_editions (key),
  team_id uuid not null references public.elemental_teams (id) on delete cascade,
  invited_at timestamptz not null default now(),
  invited_by uuid,
  revoked_at timestamptz,
  constraint elemental_demo_day_invites_team_key unique (edition, team_id)
);

-- One answer per student (registration member).
create table if not exists public.elemental_demo_day_rsvps (
  id uuid primary key default gen_random_uuid(),
  edition text not null references public.elemental_editions (key),
  registration_member_id uuid not null references public.hackathon_event_registration_members (id) on delete cascade,
  registration_id uuid not null,
  team_id uuid references public.elemental_teams (id) on delete set null,
  attending boolean not null,
  late boolean not null default false,
  letter_wanted boolean not null default false,
  letter_school text check (letter_school is null or char_length(letter_school) <= 200),
  letter_full_name_th text check (letter_full_name_th is null or char_length(letter_full_name_th) <= 200),
  guests jsonb not null default '[]'::jsonb check (jsonb_typeof(guests) = 'array' and jsonb_array_length(guests) <= 1),
  answered_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  parent_name text check (parent_name is null or char_length(parent_name) <= 120),
  parent_relationship text check (parent_relationship is null or char_length(parent_relationship) <= 60),
  parent_phone text check (parent_phone is null or parent_phone ~ '^[0-9]{9,15}$'),
  parent_signed_at timestamptz,
  parent_sign_mode text check (parent_sign_mode is null or parent_sign_mode in ('in_person', 'link')),
  parent_signature_path text,
  parent_signature_strokes jsonb,
  parent_photo_ok boolean,
  parent_ip text,
  parent_user_agent text,
  constraint elemental_demo_day_rsvps_member_key unique (edition, registration_member_id),
  constraint elemental_demo_day_rsvps_letter check (
    not letter_wanted or (letter_school is not null and letter_full_name_th is not null)
  )
);

-- Columns added after the first draft, also for a database where the table already exists.
alter table public.elemental_demo_day_rsvps add column if not exists guests jsonb not null default '[]'::jsonb;
alter table public.elemental_demo_day_rsvps add column if not exists parent_phone text;

create index if not exists elemental_demo_day_rsvps_team_idx on public.elemental_demo_day_rsvps (edition, team_id);

alter table public.elemental_demo_day_invites enable row level security;
alter table public.elemental_demo_day_rsvps enable row level security;

revoke all on table public.elemental_demo_day_invites from public, anon, authenticated, elemental_bot;
revoke all on table public.elemental_demo_day_rsvps from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_demo_day_invites to service_role;
grant all on table public.elemental_demo_day_rsvps to service_role;

drop policy if exists "admins read elemental_demo_day_invites" on public.elemental_demo_day_invites;
create policy "admins read elemental_demo_day_invites" on public.elemental_demo_day_invites for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));
drop policy if exists "admins read elemental_demo_day_rsvps" on public.elemental_demo_day_rsvps;
create policy "admins read elemental_demo_day_rsvps" on public.elemental_demo_day_rsvps for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

-- Guests a student invites join the existing guest list (name tags, check-in).
alter table public.elemental_demo_day_guests add column if not exists invited_by_member_id uuid
  references public.hackathon_event_registration_members (id) on delete set null;
alter table public.elemental_demo_day_guests add column if not exists relationship text
  check (relationship is null or char_length(relationship) <= 60);

-- Signature images, rendered by the server from the drawn strokes. Private: admins view through signed URLs.
insert into storage.buckets (id, name, public)
values ('hackathon-demo-day-signatures', 'hackathon-demo-day-signatures', false)
on conflict (id) do nothing;

comment on table public.elemental_demo_day_invites is
  'Elemental Demo Day: invited island teams. Service role only (RLS on, no grants, admin-only SELECT).';
comment on table public.elemental_demo_day_rsvps is
  'Elemental Demo Day answers and hand-drawn parent consent, one per student. Service role only. Delete after 31 Mar 2027.';
