-- Elemental end-of-event feedback, which unlocks the certificate (HAC-128,
-- Big, 2026-12-13). One row per paid sign-up (every Elemental sign-up is one
-- person). The form saves a draft as the student goes (submitted_at null);
-- submitting stamps submitted_at and the name the student typed or confirmed
-- for the certificate.
--
-- Privacy: participants are minors. The answers hold no name, school or
-- contact; certificate_name is the only personal field and goes only on the
-- student's own certificate. No browser role can read or write this table:
-- the website checks the signed-in account and uses the service role, and
-- staff see totals only (/admin/hackathon/feedback), computed on the server.
--
-- Additive and idempotent.

create table if not exists public.hackathon_event_feedback (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  registration_id uuid not null
    references public.hackathon_event_registrations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  form_version text not null,
  answers jsonb not null default '{}'::jsonb,
  step smallint not null default 0,
  certificate_name text,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_slug, registration_id)
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'hackathon_event_feedback_answers_object') then
    alter table public.hackathon_event_feedback
      add constraint hackathon_event_feedback_answers_object check (jsonb_typeof(answers) = 'object');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'hackathon_event_feedback_step_range') then
    alter table public.hackathon_event_feedback
      add constraint hackathon_event_feedback_step_range check (step between 0 and 9);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'hackathon_event_feedback_name_length') then
    alter table public.hackathon_event_feedback
      add constraint hackathon_event_feedback_name_length
      check (certificate_name is null or char_length(certificate_name) between 2 and 60);
  end if;
  -- A submitted form always has the name for its certificate.
  if not exists (select 1 from pg_constraint where conname = 'hackathon_event_feedback_submitted_named') then
    alter table public.hackathon_event_feedback
      add constraint hackathon_event_feedback_submitted_named
      check (submitted_at is null or certificate_name is not null);
  end if;
end $$;

create index if not exists hackathon_event_feedback_submitted_idx
  on public.hackathon_event_feedback (event_slug, submitted_at);

alter table public.hackathon_event_feedback enable row level security;

-- Supabase grants the browser roles every table by default; take that back.
-- No policies: only the service role (which bypasses RLS) reads or writes.
revoke all on table public.hackathon_event_feedback from anon, authenticated;
