-- Elemental orientation form (Angpao, 2026-12-04): after the orientation
-- call, each participant answers nine short questions (team name, real name,
-- hackathon experience 0-10, onsite interest, province, school year, the
-- faculty they want, workshop wishes, how the team formed).
--
-- One row per paid sign-up, editable later. Keyed to the sign-up (the
-- participant) and stamped with the account that saved it.
--
-- Students are minors: RLS on, an admin read policy, and no student or anon
-- policy. The page reads and writes through the service role only after
-- checking the signed-in account owns the sign-up (lib/supabase/
-- elemental-orientation.ts), so nobody reads another participant's answers.
--
-- Prod-first apply (AGENTS.md): additive and idempotent, safe to run twice.

create table if not exists public.hackathon_orientation_answers (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  registration_id uuid not null
    references public.hackathon_event_registrations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  team_name text not null check (char_length(team_name) between 1 and 80),
  full_name text not null check (char_length(full_name) between 1 and 120),
  experience smallint not null check (experience between 0 and 10),
  onsite text not null check (onsite in ('yes', 'no')),
  province text not null check (char_length(province) between 1 and 60),
  grade text not null check (grade in ('m1', 'm2', 'm3', 'm4', 'm5', 'm6')),
  faculty text not null check (char_length(faculty) between 1 and 200),
  workshop_wish text check (workshop_wish is null or char_length(workshop_wish) <= 1000),
  team_formed text not null check (team_formed in ('self', 'at_event', 'self_plus_event')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (registration_id)
);

create index if not exists hackathon_orientation_answers_event_idx
  on public.hackathon_orientation_answers (event_slug);

alter table public.hackathon_orientation_answers enable row level security;

revoke all on table public.hackathon_orientation_answers from anon, authenticated;
grant select on table public.hackathon_orientation_answers to authenticated;
grant select, insert, update, delete on table public.hackathon_orientation_answers to service_role;

-- Staff read the answers; the answers are the student's own, so admins only read.
drop policy if exists "admins read hackathon orientation answers"
  on public.hackathon_orientation_answers;
create policy "admins read hackathon orientation answers"
  on public.hackathon_orientation_answers for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

-- A participant may read the row their own account saved, and nothing else.
drop policy if exists "participants read own orientation answers"
  on public.hackathon_orientation_answers;
create policy "participants read own orientation answers"
  on public.hackathon_orientation_answers for select to authenticated
  using (user_id = auth.uid());
