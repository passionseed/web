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
--
-- Security review of #451 (Squad 7c):
--   - The consent evidence on hackathon_event_registration_members (every
--     column this migration adds) is written by the server only. The older
--     admin policy lets an admin's own session write whole member rows through
--     the Data API, so a trigger refuses changes to these columns from the
--     anon and authenticated roles. Staff record a LINE or paper sign-off on
--     /admin/hackathon/before-start, which writes through the service role.
--   - Research needs the member's own yes, and only a one-person sign-up
--     ties a member to their own account: the same trigger refuses
--     student_research_opt_in = true on a group sign-up.
--   - Admins read questionnaire answers but never write them.
--   - hackathon_discord_link_states: the one-time state that lets a sign-up's
--     account (not the pay link) add a Discord on a second account.
--   - hackathon_account_code_challenges: the email code works once.
--   Both are server-only: RLS on, no policies.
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

-- Admins read the answers and manage hand-ins. No anon or student policies:
-- the public flow goes through the service role after checking the signed-in
-- account. Answers are the student's own, so admins only read them.
drop policy if exists "admins manage hackathon research responses"
  on public.hackathon_research_responses;
drop policy if exists "admins read hackathon research responses"
  on public.hackathon_research_responses;
create policy "admins read hackathon research responses"
  on public.hackathon_research_responses for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

drop policy if exists "admins manage hackathon event handins"
  on public.hackathon_event_handins;
create policy "admins manage hackathon event handins"
  on public.hackathon_event_handins for all to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

-- Consent evidence is the server's to write (security review of #451). The
-- browser roles, an admin's own session included, can't set or change these
-- columns; the service role and migrations can. A group sign-up never holds a
-- student's research yes: nobody on it answers for themselves.
create or replace function public.hackathon_member_consent_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if num_nonnulls(
        new.parent_email, new.parent_token_hash, new.parent_token_expires_at, new.parent_email_sent_at,
        new.parent_signed_name, new.parent_relationship, new.parent_consented_at, new.parent_declined_at,
        new.parent_withdrawn_at, new.parent_research_opt_in, new.parent_consent_ip, new.parent_consent_user_agent,
        new.research_notice_version, new.student_research_opt_in, new.start_answered_at, new.end_answered_at,
        new.parent_offline_consent_at, new.parent_offline_consent_via, new.parent_offline_consent_note,
        new.parent_offline_consent_by
      ) > 0 then
        raise exception 'hackathon consent columns are written by the server only' using errcode = '42501';
      end if;
    elsif row(
        new.parent_email, new.parent_token_hash, new.parent_token_expires_at, new.parent_email_sent_at,
        new.parent_signed_name, new.parent_relationship, new.parent_consented_at, new.parent_declined_at,
        new.parent_withdrawn_at, new.parent_research_opt_in, new.parent_consent_ip, new.parent_consent_user_agent,
        new.research_notice_version, new.student_research_opt_in, new.start_answered_at, new.end_answered_at,
        new.parent_offline_consent_at, new.parent_offline_consent_via, new.parent_offline_consent_note,
        new.parent_offline_consent_by
      ) is distinct from row(
        old.parent_email, old.parent_token_hash, old.parent_token_expires_at, old.parent_email_sent_at,
        old.parent_signed_name, old.parent_relationship, old.parent_consented_at, old.parent_declined_at,
        old.parent_withdrawn_at, old.parent_research_opt_in, old.parent_consent_ip, old.parent_consent_user_agent,
        old.research_notice_version, old.student_research_opt_in, old.start_answered_at, old.end_answered_at,
        old.parent_offline_consent_at, old.parent_offline_consent_via, old.parent_offline_consent_note,
        old.parent_offline_consent_by
      ) then
      raise exception 'hackathon consent columns are written by the server only' using errcode = '42501';
    end if;
  end if;
  if new.student_research_opt_in is true and exists (
    select 1 from public.hackathon_event_registrations r
    where r.id = new.registration_id and r.member_count <> 1
  ) then
    raise exception 'a group sign-up holds no research yes' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists hackathon_member_consent_guard on public.hackathon_event_registration_members;
create trigger hackathon_member_consent_guard
  before insert or update on public.hackathon_event_registration_members
  for each row execute function public.hackathon_member_consent_guard();

-- The one-time state a sign-up's own account gets before adding Discord on a
-- second account (lib/hackathon/elemental/discord-link-state.ts). Only the
-- sha256 of the state is kept; the raw value sits in an httpOnly cookie.
create table if not exists public.hackathon_discord_link_states (
  state_hash text primary key,
  registration_id uuid not null
    references public.hackathon_event_registrations(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists hackathon_discord_link_states_registration_idx
  on public.hackathon_discord_link_states (registration_id);

-- One row per email code sent (lib/hackathon/elemental/account-code-store.ts):
-- keyed hashes of who it's for and of the code, spent once.
create table if not exists public.hackathon_account_code_challenges (
  id uuid primary key default gen_random_uuid(),
  subject_hash text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists hackathon_account_code_challenges_lookup_idx
  on public.hackathon_account_code_challenges (subject_hash, code_hash);

-- Server-only: row level security on and no policies, so only the service
-- role (which bypasses it) reads or writes them.
alter table public.hackathon_discord_link_states enable row level security;
alter table public.hackathon_account_code_challenges enable row level security;
