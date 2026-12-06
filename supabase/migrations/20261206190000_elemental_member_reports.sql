-- Elemental: students report a teammate, staff take someone out of a team (Big, 2026-12-06).
--
-- NOT APPLIED. Needs Big's go and a `supabase db push` by the release lead.
-- Until then the report button says it can't send yet, and the staff page at
-- /admin/hackathon/elemental/teams still lists every team and can take someone
-- out on the web (the island part waits for this migration, or for the bot's
-- web team sync while web team changes are open).
--
-- 1. hackathon_team_member_reports
--    A student on a web team reports a teammate from their own page (the
--    team card on the pay page and on the hackathon home): who, one of four
--    reasons, and an optional short note. Staff see the reports on the admin
--    page and decide; a report never takes anyone out by itself. One open
--    report per reporter and teammate (a second press changes nothing).
--
-- 2. elemental_staff_unteam_registration(edition, registration, actor)
--    Takes a sign-up's members off their island team, for the staff page's
--    "take out of team" button. The web side (hackathon_event_registrations
--    team_id) is changed by the server code first. The island reconcile
--    trigger (elemental__members_reconcile) flags the team, so the bot's
--    channel sweep takes away their team room and board access, as for a
--    web sync leave. Staff rows are never touched. Works after web team
--    changes close (the bot's web team sync stops then). Returns how many
--    member rows came off a team.
--
-- Students are minors. The table has RLS on, no grants to anon,
-- authenticated or elemental_bot, and only an admin-only SELECT policy (as on
-- every elemental_* table): every read and write goes through server code
-- with the service role after an explicit check (the pay token of a sign-up
-- on that team, or an admin). The note is shown only on the admin page; the
-- staff Discord ping carries the team and the reason, never names or the note.
--
-- Additive and idempotent: CREATE TABLE / INDEX IF NOT EXISTS, CREATE OR
-- REPLACE FUNCTION, RLS enable is a no-op when already on.

create table if not exists public.hackathon_team_member_reports (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  team_id uuid references public.hackathon_event_teams (id) on delete set null,
  reporter_registration_id uuid not null references public.hackathon_event_registrations (id) on delete cascade,
  reported_registration_id uuid not null references public.hackathon_event_registrations (id) on delete cascade,
  -- The first name the reporter picked, as the team card showed it.
  reported_name text not null check (char_length(reported_name) between 1 and 80),
  reason text not null check (reason in ('not_teammate', 'not_working', 'behaviour', 'other')),
  note text check (note is null or char_length(note) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'removed', 'dismissed')),
  handled_at timestamptz,
  handled_by uuid,
  staff_notified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint hackathon_team_member_reports_not_self check (reporter_registration_id <> reported_registration_id)
);

-- One open report per reporter and teammate.
create unique index if not exists hackathon_team_member_reports_open_idx
  on public.hackathon_team_member_reports (reporter_registration_id, reported_registration_id)
  where status = 'open';

create index if not exists hackathon_team_member_reports_event_idx
  on public.hackathon_team_member_reports (event_slug, created_at desc);

alter table public.hackathon_team_member_reports enable row level security;

revoke all on table public.hackathon_team_member_reports from public, anon, authenticated, elemental_bot;
grant all on table public.hackathon_team_member_reports to service_role;

drop policy if exists "admins read hackathon_team_member_reports" on public.hackathon_team_member_reports;
create policy "admins read hackathon_team_member_reports" on public.hackathon_team_member_reports for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.hackathon_team_member_reports is
  'A student reports a teammate on their web hackathon team; staff decide on /admin/hackathon/elemental/teams. Service role only (RLS on, no grants, admin-only SELECT policy).';

create or replace function public.elemental_staff_unteam_registration(p_edition text, p_registration_id uuid, p_actor text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer := 0;
  v_teams uuid[];
begin
  if p_edition is null or p_registration_id is null then
    return 0;
  end if;
  perform public.elemental__lock(p_edition);

  select coalesce(array_agg(distinct m.team_id), '{}') into v_teams
  from public.elemental_members m
  join public.hackathon_event_registration_members rm on rm.id = m.registration_member_id
  where rm.registration_id = p_registration_id and m.edition = p_edition
    and not m.is_staff and m.team_id is not null;

  if cardinality(v_teams) = 0 then
    return 0;
  end if;

  with gone as (
    update public.elemental_members m
    set team_id = null, updated_at = now()
    from public.hackathon_event_registration_members rm
    where rm.registration_id = p_registration_id and m.registration_member_id = rm.id
      and m.edition = p_edition and not m.is_staff and m.team_id is not null
    returning m.discord_user_id
  ), cancelled as (
    update public.elemental_team_invites i
    set state = 'cancelled', responded_at = now()
    from gone
    where i.team_id = any (v_teams) and i.discord_user_id = gone.discord_user_id and i.state <> 'cancelled'
    returning i.id
  )
  select count(*) into v_count from gone;

  perform public.elemental__audit(p_edition, left(coalesce(p_actor, ''), 64), 'web_staff_remove', t::text,
    jsonb_build_object('members', v_count))
  from unnest(v_teams) as t;

  return v_count;
end;
$$;

revoke all on function public.elemental_staff_unteam_registration(text, uuid, text) from public, anon, authenticated, elemental_bot;
grant execute on function public.elemental_staff_unteam_registration(text, uuid, text) to service_role;

comment on function public.elemental_staff_unteam_registration(text, uuid, text) is
  'Staff page "take out of team": a sign-up''s non-staff members come off their island team; the reconcile trigger flags the team for the bot''s channel sweep. Service role only.';
