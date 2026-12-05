-- Elemental consent: database fixes from the re-check of #451's security
-- fixes (Squad 7d). 20261201205000 is on main and may already be applied, so
-- it is left exactly as it is. Everything here is additive and idempotent,
-- and applies whether or not 205000 has run: in either order, the end state
-- is the same (supabase/tests/elemental/consent-recheck-migration.sh).
--
--   1. Research needs the student's own yes, and nobody on a group sign-up
--      answers for themselves. Any yes already on a group row is cleared
--      first, before the guard below goes in.
--   2. A second guard refuses a new yes on a group sign-up, counting member
--      rows as well as member_count, and clears a yes left from before it
--      became a group instead of raising. It is named to fire before 205000's
--      hackathon_member_consent_guard, so that guard never meets a stale yes:
--      no withdrawal, or any other update of such a row, is ever blocked.
--   3. When a sign-up becomes a group (member_count changes, or a member row
--      is added or moved onto it), every student research yes on it goes
--      back to no.
--   4. The two server-only tables (Discord link states, email code
--      challenges) grant anon and authenticated nothing, and the service role
--      what the server does with them: set here, not left to the defaults.

-- 205000 adds this column. Added here too, so the triggers below work even
-- if this file runs first; 205000's own "add column if not exists" then
-- leaves it be.
alter table public.hackathon_event_registration_members
  add column if not exists student_research_opt_in boolean;

-- 1. Clear any yes on a group row before guarding. (None exist in
-- production, where the column is new; this keeps the order safe anywhere.)
update public.hackathon_event_registration_members m
set student_research_opt_in = false
where m.student_research_opt_in is true
  and (
    exists (
      select 1 from public.hackathon_event_registrations r
      where r.id = m.registration_id and r.member_count <> 1
    )
    or exists (
      select 1 from public.hackathon_event_registration_members o
      where o.registration_id = m.registration_id and o.id <> m.id
    )
  );

-- 2. A group holds no research yes. Setting one is refused; one left from
-- before the sign-up became a group is cleared and the rest of the update
-- goes through (a withdrawal above all).
create or replace function public.hackathon_member_group_research_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.student_research_opt_in is true and (
    exists (
      select 1 from public.hackathon_event_registrations r
      where r.id = new.registration_id and r.member_count <> 1
    )
    or exists (
      select 1 from public.hackathon_event_registration_members o
      where o.registration_id = new.registration_id and o.id <> new.id
    )
  ) then
    if tg_op = 'UPDATE' and old.student_research_opt_in is true then
      new.student_research_opt_in := false;
    else
      raise exception 'a group sign-up holds no research yes' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

-- BEFORE row triggers fire in name order, and this one must run before
-- 205000's hackathon_member_consent_guard ("clear" sorts before "consent").
drop trigger if exists hackathon_member_clear_group_research on public.hackathon_event_registration_members;
create trigger hackathon_member_clear_group_research
  before insert or update on public.hackathon_event_registration_members
  for each row execute function public.hackathon_member_group_research_guard();

-- 3. A sign-up that becomes a group loses every student research yes.
-- Security definer, so the clean-up runs as this function's owner: whoever
-- made the change (an admin's own session included) isn't blocked by 205000's
-- rule that only the server writes consent columns, for a write they didn't
-- ask for.
create or replace function public.hackathon_group_research_reset()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  reg_id uuid;
begin
  -- Separate statements: each table's row only has its own fields.
  if tg_table_name = 'hackathon_event_registrations' then
    reg_id := new.id;
  else
    reg_id := new.registration_id;
  end if;
  if exists (
    select 1 from public.hackathon_event_registrations r
    where r.id = reg_id and r.member_count <> 1
  ) or (
    select count(*) from public.hackathon_event_registration_members m
    where m.registration_id = reg_id
  ) > 1 then
    update public.hackathon_event_registration_members m
    set student_research_opt_in = false
    where m.registration_id = reg_id and m.student_research_opt_in is true;
  end if;
  return null;
end;
$$;

-- Fired by the triggers below only; nobody calls it (firing needs no EXECUTE).
revoke execute on function public.hackathon_group_research_reset() from public, anon, authenticated;

-- member_count changed.
drop trigger if exists hackathon_group_research_reset on public.hackathon_event_registrations;
create trigger hackathon_group_research_reset
  after update of member_count on public.hackathon_event_registrations
  for each row
  when (new.member_count is distinct from old.member_count)
  execute function public.hackathon_group_research_reset();

-- A member row added to, or moved onto, a sign-up. The reset's own update
-- sets no registration_id, so it doesn't fire this again.
drop trigger if exists hackathon_group_research_reset on public.hackathon_event_registration_members;
create trigger hackathon_group_research_reset
  after insert or update of registration_id on public.hackathon_event_registration_members
  for each row execute function public.hackathon_group_research_reset();

-- 4. The server-only tables. Same definitions as 205000, created here only if
-- this file runs first (205000's "create table if not exists" then skips
-- them), so the grants below always land on them.
create table if not exists public.hackathon_discord_link_states (
  state_hash text primary key,
  registration_id uuid not null
    references public.hackathon_event_registrations(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.hackathon_account_code_challenges (
  id uuid primary key default gen_random_uuid(),
  subject_hash text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.hackathon_discord_link_states enable row level security;
alter table public.hackathon_account_code_challenges enable row level security;

revoke all on table public.hackathon_discord_link_states from anon, authenticated;
revoke all on table public.hackathon_account_code_challenges from anon, authenticated;
grant select, insert, update, delete on table public.hackathon_discord_link_states to service_role;
grant select, insert, update, delete on table public.hackathon_account_code_challenges to service_role;
