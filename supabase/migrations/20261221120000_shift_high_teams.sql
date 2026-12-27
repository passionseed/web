-- SHIFT High teams (PS-343): one row per team, its members, its whiteboard and its ship's
-- station, plus the answers the team submits from its whiteboard and the mentors' reviews.
--
--   shift_high_teams:              the team, its board, its station (1 to 12) and its black-hole flag.
--   shift_high_team_members:       who is in which team; one team per person.
--   shift_high_submissions:        a lasso of whiteboard elements sent for the team's station,
--                                  then approved (the ship moves on) or sent back with a note.
--
-- Every team starts at station 1 and moves on only when a mentor approves its answer
-- (Big, 21 Dec). The station used to be stored per person (shift_high_map_positions);
-- that table stays for compatibility, the map now reads the team's.
--
-- Additive and idempotent: production is the first database to run this. Written and read
-- only by server code with the service role, after checking who is calling. RLS on with no
-- policies keeps anon and authenticated out. Students are mostly minors: no personal data
-- in names, notes or answers beyond what the team itself writes on its board.

create table if not exists public.shift_high_teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  -- One line on what the team builds, written by the team.
  project text check (project is null or char_length(project) <= 200),
  -- The team's whiteboard. Teams made their boards on /whiteboard on 21 Dec and attach them here.
  whiteboard_id uuid references public.whiteboards (id) on delete set null,
  -- Map station 1 to 12 (lib/content/shift-high/stations.ts). Moves only on a mentor's approval.
  station smallint not null default 1 check (station between 1 and 12),
  -- Set while the team has parked its ship in the black hole (หลุมดำ): stuck or pivoting.
  danger_since timestamptz,
  -- What the team is stuck on, in its own words. Read by mentors.
  danger_note text check (danger_note is null or char_length(danger_note) <= 300),
  -- The secret part of the team's invite link (/shift-high/team/join/<token>).
  invite_token text not null default replace(gen_random_uuid()::text, '-', ''),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists shift_high_teams_invite_uidx on public.shift_high_teams (invite_token);
-- A board belongs to at most one team.
create unique index if not exists shift_high_teams_board_uidx
  on public.shift_high_teams (whiteboard_id) where whiteboard_id is not null;

alter table public.shift_high_teams enable row level security;
revoke all on table public.shift_high_teams from anon, authenticated;

comment on table public.shift_high_teams is
  'SHIFT High teams: name, project line, whiteboard, map station and black-hole flag. Service role only; students are mostly minors.';

create table if not exists public.shift_high_team_members (
  team_id uuid not null references public.shift_high_teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

-- One team per person.
create unique index if not exists shift_high_team_members_user_uidx on public.shift_high_team_members (user_id);

alter table public.shift_high_team_members enable row level security;
revoke all on table public.shift_high_team_members from anon, authenticated;

comment on table public.shift_high_team_members is
  'SHIFT High: who is in which team (one team per person). Service role only.';

create table if not exists public.shift_high_submissions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.shift_high_teams (id) on delete cascade,
  -- The team's station when it submitted: the answer is for this station.
  station smallint not null check (station between 1 and 12),
  whiteboard_id uuid references public.whiteboards (id) on delete set null,
  -- The lassoed Excalidraw elements as they were when sent (a copy: the board keeps changing).
  elements jsonb not null check (jsonb_typeof(elements) = 'array' and jsonb_array_length(elements) between 1 and 500),
  submitted_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz not null default now(),
  -- pending: waiting for a mentor. approved: the ship moved on. returned: sent back with a note.
  -- withdrawn: replaced by a newer answer before anyone reviewed it.
  status text not null default 'pending' check (status in ('pending', 'approved', 'returned', 'withdrawn')),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  -- The mentor's note, read by the whole team. Required when sending back.
  note text check (note is null or char_length(note) <= 1000)
);

-- At most one answer waiting per team.
create unique index if not exists shift_high_submissions_pending_uidx
  on public.shift_high_submissions (team_id) where status = 'pending';
create index if not exists shift_high_submissions_team_idx
  on public.shift_high_submissions (team_id, submitted_at desc);
create index if not exists shift_high_submissions_queue_idx
  on public.shift_high_submissions (submitted_at) where status = 'pending';

alter table public.shift_high_submissions enable row level security;
revoke all on table public.shift_high_submissions from anon, authenticated;

comment on table public.shift_high_submissions is
  'SHIFT High: answers teams lasso on their whiteboard for a station, and the mentors'' reviews. Service role only.';

-- Sends an answer for the team's current station. Replaces any answer still waiting.
-- Locks the team row first, as shift_high_review_submission does, so the two never deadlock.
create or replace function public.shift_high_submit(
  p_team uuid,
  p_user uuid,
  p_board uuid,
  p_elements jsonb
) returns public.shift_high_submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_station smallint;
  v_row public.shift_high_submissions;
begin
  select station into v_station from public.shift_high_teams where id = p_team for update;
  if not found then
    raise exception 'team not found' using errcode = 'P0002';
  end if;
  update public.shift_high_submissions set status = 'withdrawn' where team_id = p_team and status = 'pending';
  insert into public.shift_high_submissions (team_id, station, whiteboard_id, elements, submitted_by)
  values (p_team, v_station, p_board, p_elements, p_user)
  returning * into v_row;
  return v_row;
end;
$$;

-- A mentor approves (the ship moves one station on, and leaves the black hole) or sends the
-- answer back with a note. Only a waiting answer can be reviewed; reviewing twice does nothing.
-- Approving moves the ship only if the team is still at the answer's station, so two mentors
-- approving at once move it once.
create or replace function public.shift_high_review_submission(
  p_submission uuid,
  p_reviewer uuid,
  p_approve boolean,
  p_note text
) returns table (team_id uuid, station smallint, status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team uuid;
  v_sub public.shift_high_submissions;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select s.team_id into v_team from public.shift_high_submissions s where s.id = p_submission;
  if not found then
    return;
  end if;
  perform 1 from public.shift_high_teams t where t.id = v_team for update;
  select * into v_sub from public.shift_high_submissions s where s.id = p_submission for update;
  if v_sub.status <> 'pending' then
    return;
  end if;
  if not p_approve and v_note is null then
    raise exception 'a note is needed to send an answer back' using errcode = '22023';
  end if;

  update public.shift_high_submissions s
     set status = case when p_approve then 'approved' else 'returned' end,
         reviewed_by = p_reviewer,
         reviewed_at = now(),
         note = v_note
   where s.id = p_submission;

  if p_approve then
    update public.shift_high_teams t
       set station = least(t.station + 1, 12)::smallint,
           danger_since = null,
           danger_note = null,
           updated_at = now()
     where t.id = v_team and t.station = v_sub.station;
  end if;

  return query
    select t.id, t.station, case when p_approve then 'approved' else 'returned' end
      from public.shift_high_teams t where t.id = v_team;
end;
$$;

revoke all on function public.shift_high_submit(uuid, uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.shift_high_review_submission(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.shift_high_submit(uuid, uuid, uuid, jsonb) to service_role;
grant execute on function public.shift_high_review_submission(uuid, uuid, boolean, text) to service_role;
