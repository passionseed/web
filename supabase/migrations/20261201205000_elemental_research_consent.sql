-- Elemental: parent sign-off by email, the start and end questionnaires,
-- research opt-in, and the web hand-in.
--
-- After paying and connecting Discord (which creates the PassionSeed account),
-- each member answers a questionnaire, and a parent of anyone under 20 signs
-- from an emailed link. Research use needs a yes from both the parent and the
-- student; saying no changes nothing else. A team can hand in only when every
-- paid member of the team has finished both steps (Big, 2026-11-30).
--
-- The parent has no account: the emailed link token is the credential, and
-- only its sha256 is stored (same pattern as shift_applications). The link
-- stops working at parent_token_expires_at (14 days after it is sent); a new
-- link replaces the old one.
-- When a parent never answers the email but confirms by LINE or on paper,
-- staff record that on /admin/hackathon/before-start (parent_offline_consent_*,
-- with a required note and the staff account). It counts as the parent's
-- sign-off for the hand-in only, never as a research yes; an online decline or
-- withdrawal still wins.
-- Nobody reads these from the browser: pages go through the service role.
-- Additive and idempotent: safe to apply straight to production.

alter table public.hackathon_event_registration_members
  add column if not exists parent_email text,
  add column if not exists parent_token_hash text,
  add column if not exists parent_token_expires_at timestamptz,
  add column if not exists parent_email_sent_at timestamptz,
  add column if not exists parent_signed_name text,
  add column if not exists parent_relationship text,
  add column if not exists parent_consented_at timestamptz,
  add column if not exists parent_declined_at timestamptz,
  add column if not exists parent_withdrawn_at timestamptz,
  add column if not exists parent_research_opt_in boolean,
  add column if not exists parent_consent_ip text,
  add column if not exists parent_consent_user_agent text,
  add column if not exists research_notice_version text,
  add column if not exists student_research_opt_in boolean,
  add column if not exists start_answered_at timestamptz,
  add column if not exists end_answered_at timestamptz,
  add column if not exists parent_offline_consent_at timestamptz,
  add column if not exists parent_offline_consent_via text
    check (parent_offline_consent_via in ('line', 'paper')),
  add column if not exists parent_offline_consent_note text
    check (char_length(parent_offline_consent_note) between 3 and 300),
  add column if not exists parent_offline_consent_by uuid
    references auth.users(id) on delete set null;

create unique index if not exists hackathon_event_members_parent_token_key
  on public.hackathon_event_registration_members (parent_token_hash)
  where parent_token_hash is not null;
create index if not exists hackathon_event_members_parent_email_idx
  on public.hackathon_event_registration_members (parent_email, parent_email_sent_at)
  where parent_email is not null;

-- One row per member per phase ('start' after connecting Discord, 'end' after
-- the hand-in). Answers are kept whatever the research choice; analysis only
-- uses members whose parent and student both said yes.
create table if not exists public.hackathon_research_responses (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  registration_id uuid not null
    references public.hackathon_event_registrations(id) on delete cascade,
  member_id uuid not null
    references public.hackathon_event_registration_members(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  phase text not null check (phase in ('start', 'end')),
  questionnaire_version text not null,
  answers jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (member_id, phase)
);

create index if not exists hackathon_research_responses_event_idx
  on public.hackathon_research_responses (event_slug, phase);

-- One hand-in per team (or per sign-up with no team), editable until the
-- deadline. team_key is the team id, or 'reg:<registration id>' when alone.
create table if not exists public.hackathon_event_handins (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  team_key text not null,
  team_id uuid,
  registration_id uuid not null
    references public.hackathon_event_registrations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  project_name text not null,
  video_url text not null,
  description text not null,
  prototype_url text,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_slug, team_key)
);

alter table public.hackathon_research_responses enable row level security;
alter table public.hackathon_event_handins enable row level security;

-- Admins read and manage everything. No anon or student policies: the public
-- flow goes through the service role after checking the signed-in account.
drop policy if exists "admins manage hackathon research responses"
  on public.hackathon_research_responses;
create policy "admins manage hackathon research responses"
  on public.hackathon_research_responses for all to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

drop policy if exists "admins manage hackathon event handins"
  on public.hackathon_event_handins;
create policy "admins manage hackathon event handins"
  on public.hackathon_event_handins for all to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));
