-- Elemental Demo Day: students who asked for follow-up on the feedback form (Angpao, 2026-12-13).
--
-- On Demo Day (12 Dec 2026) students answered a feedback form in the separate
-- vote app. Two ticks ask for follow-up: "help mentor our team" and "keep
-- working on the project", and those students left a contact. Staff read them
-- at /admin/hackathon/elemental/mentoring, next to what the web app already
-- knows about each student and team.
--
-- Staff record how each follow-up went: a status (not contacted yet, interested,
-- not interested, can't contact) and a free note. The import never touches those.
--
-- Rows are copied in by scripts/elemental-import-demo-day-feedback.ts from an
-- export of the vote app. source_key is a hash of the vote app's row key, so
-- running the import twice updates rows instead of adding them.
--
-- Students are minors and this table holds a contact they typed. Same rules as
-- every elemental_* table: RLS on, no grants to anon, authenticated or
-- elemental_bot, an admin-only SELECT policy, and every read goes through
-- server code with the service role after requireAdmin.
--
-- Retention: delete the rows once follow-up is done (staff run this by hand):
--   delete from public.elemental_demo_day_feedback where edition = 'elemental-2026';
--
-- Additive and idempotent.

create table if not exists public.elemental_demo_day_feedback (
  id uuid primary key default gen_random_uuid(),
  edition text not null,
  source_key text not null check (char_length(source_key) between 8 and 128),
  team_id uuid references public.elemental_teams (id) on delete set null,
  registration_member_id uuid references public.hackathon_event_registration_members (id) on delete set null,
  typed_name text check (typed_name is null or char_length(typed_name) <= 120),
  typed_team text check (typed_team is null or char_length(typed_team) <= 120),
  contact text check (contact is null or char_length(contact) <= 200),
  wants_mentoring boolean not null default false,
  wants_continue boolean not null default false,
  rating_day smallint check (rating_day is null or rating_day between 1 and 5),
  rating_hackathon smallint check (rating_hackathon is null or rating_hackathon between 1 and 5),
  nps smallint check (nps is null or nps between 0 and 10),
  liked text check (liked is null or char_length(liked) <= 2000),
  improve text check (improve is null or char_length(improve) <= 2000),
  other text check (other is null or char_length(other) <= 2000),
  voted_popular text check (voted_popular is null or char_length(voted_popular) <= 120),
  voted_talk text check (voted_talk is null or char_length(voted_talk) <= 120),
  answered_at timestamptz,
  -- Staff follow-up, set on the admin page.
  follow_up_status text not null default 'not_contacted'
    check (follow_up_status in ('not_contacted', 'interested', 'not_interested', 'cant_contact')),
  follow_up_note text check (follow_up_note is null or char_length(follow_up_note) <= 2000),
  follow_up_updated_at timestamptz,
  follow_up_updated_by uuid,
  created_at timestamptz not null default now(),
  constraint elemental_demo_day_feedback_source unique (edition, source_key)
);

create index if not exists elemental_demo_day_feedback_edition_idx
  on public.elemental_demo_day_feedback (edition, wants_mentoring);

alter table public.elemental_demo_day_feedback enable row level security;

revoke all on table public.elemental_demo_day_feedback from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_demo_day_feedback to service_role;

drop policy if exists "admins read elemental_demo_day_feedback" on public.elemental_demo_day_feedback;
create policy "admins read elemental_demo_day_feedback" on public.elemental_demo_day_feedback for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.elemental_demo_day_feedback is
  'Demo Day feedback answers from students who asked for follow-up, copied from the vote app. Admin page only (RLS on, no grants, admin-only SELECT policy). Holds a contact typed by a minor: delete after follow-up.';
