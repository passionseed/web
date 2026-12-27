-- SHIFT High (PS-343): a team may work one station ahead while its answer waits for a mentor
-- (Big, 21 Dec: "can keep working on the next one when submitted and i havent graded").
--
-- 1. One answer waiting per team AND station (was: one per team), so station N and N+1 can both wait.
-- 2. shift_high_submit gains p_station: the team's current station, or the next one while the
--    current one waits. Sending again for a station replaces only that station's waiting answer.
--    The 4-argument version stays and keeps its old meaning (current station), so code that calls
--    it keeps working while this rolls out.
-- The ship still moves only on approval, one station per approval (shift_high_review_submission,
-- unchanged: it moves the ship only if the team is still at the answer's station).
--
-- Idempotent. Dropping the old index only loosens a rule the new index replaces.

create unique index if not exists shift_high_submissions_pending_station_uidx
  on public.shift_high_submissions (team_id, station) where status = 'pending';
drop index if exists public.shift_high_submissions_pending_uidx;

create or replace function public.shift_high_submit(
  p_team uuid,
  p_user uuid,
  p_board uuid,
  p_elements jsonb,
  p_station smallint
) returns public.shift_high_submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current smallint;
  v_row public.shift_high_submissions;
begin
  -- Lock the team row first, as shift_high_review_submission does, so the two never deadlock.
  select station into v_current from public.shift_high_teams where id = p_team for update;
  if not found then
    raise exception 'team not found' using errcode = 'P0002';
  end if;
  if p_station = v_current + 1 then
    -- One station ahead only while the current one is waiting for a mentor.
    if not exists (
      select 1 from public.shift_high_submissions s
       where s.team_id = p_team and s.station = v_current and s.status = 'pending'
    ) then
      raise exception 'answer the current station first' using errcode = '22023';
    end if;
  elsif p_station <> v_current then
    raise exception 'not this team''s station' using errcode = '22023';
  end if;
  update public.shift_high_submissions
     set status = 'withdrawn'
   where team_id = p_team and station = p_station and status = 'pending';
  insert into public.shift_high_submissions (team_id, station, whiteboard_id, elements, submitted_by)
  values (p_team, p_station, p_board, p_elements, p_user)
  returning * into v_row;
  return v_row;
end;
$$;

-- The old 4-argument version now only withdraws a waiting answer for the current station.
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
  v_current smallint;
begin
  select station into v_current from public.shift_high_teams where id = p_team;
  if not found then
    raise exception 'team not found' using errcode = 'P0002';
  end if;
  return public.shift_high_submit(p_team, p_user, p_board, p_elements, v_current);
end;
$$;

revoke all on function public.shift_high_submit(uuid, uuid, uuid, jsonb, smallint) from public, anon, authenticated;
revoke all on function public.shift_high_submit(uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.shift_high_submit(uuid, uuid, uuid, jsonb, smallint) to service_role;
grant execute on function public.shift_high_submit(uuid, uuid, uuid, jsonb) to service_role;
