-- Elemental qualifier slots (Big, 2026-12-08): the Tue 8 Dec qualifying pitch
-- timetable on Discord. Each team has one 5-minute slot in one of the judge
-- rooms (⏳ Waiting N, then ⚖️ Judge N). From its own channel a team may move
-- to a free slot, append itself after the last slot, or say it is not going
-- onsite, which frees its slot (it is still judged on its video).
--
-- Staff load the timetable with service-role SQL (rows of
-- elemental_qualifier_slots, breaks included). The bot reads and writes only
-- through the elemental_bot_qualifier_* functions below.

create table if not exists public.elemental_qualifier_slots (
  id uuid primary key default gen_random_uuid(),
  edition text not null,
  room smallint not null check (room between 1 and 10),
  starts_at timestamptz not null,
  is_break boolean not null default false,
  team_id uuid references public.elemental_teams (id) on delete set null,
  claimed_by text,
  reminded_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint elemental_qualifier_slots_room_time unique (edition, room, starts_at),
  constraint elemental_qualifier_slots_break_empty check (not is_break or team_id is null)
);

-- One slot per team at most.
create unique index if not exists elemental_qualifier_slots_one_per_team
  on public.elemental_qualifier_slots (edition, team_id) where team_id is not null;

create table if not exists public.elemental_qualifier_teams (
  edition text not null,
  team_id uuid not null references public.elemental_teams (id) on delete cascade,
  optout_at timestamptz,
  optout_by text,
  post_channel_id text,
  post_message_id text,
  updated_at timestamptz not null default now(),
  primary key (edition, team_id)
);

alter table public.elemental_qualifier_slots enable row level security;
alter table public.elemental_qualifier_teams enable row level security;

revoke all on table public.elemental_qualifier_slots from public, anon, authenticated, elemental_bot;
revoke all on table public.elemental_qualifier_teams from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_qualifier_slots to service_role;
grant all on table public.elemental_qualifier_teams to service_role;

drop policy if exists "admins read elemental_qualifier_slots" on public.elemental_qualifier_slots;
create policy "admins read elemental_qualifier_slots" on public.elemental_qualifier_slots for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));
drop policy if exists "admins read elemental_qualifier_teams" on public.elemental_qualifier_teams;
create policy "admins read elemental_qualifier_teams" on public.elemental_qualifier_teams for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.elemental_qualifier_slots is
  'Elemental qualifying pitch timetable: one row per 5-minute slot per judge room (breaks too). Service role and the bot functions only.';
comment on table public.elemental_qualifier_teams is
  'Elemental qualifying pitch, per team: not going onsite (and who said so), and the bot''s slot post in the team channel. Service role only.';

/**
 * Everything the bot needs in one read: every slot of this guild's edition
 * (with the team's name, plot, element and channel), and every live team with
 * a channel, its slot post and whether it said it is not going onsite. The
 * name is the team's display name on the web (board_name) when it set one,
 * as the staff timetable lists it, else its project name.
 */
create or replace function public.elemental_bot_qualifier_board(p_guild_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
begin
  return jsonb_build_object(
    'slots', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slot_id', s.id, 'room', s.room, 'starts_at', s.starts_at, 'is_break', s.is_break,
        'team_id', s.team_id, 'reminded_at', s.reminded_at,
        'project_name', coalesce(nullif(btrim(h.board_name), ''), t.project_name), 'plot', t.slot, 'element', t.element,
        'channel_id', t.discord_channel_id
      ) order by s.starts_at, s.room)
      from public.elemental_qualifier_slots s
      left join public.elemental_teams t on t.id = s.team_id
      left join public.hackathon_event_teams h on h.id = t.hackathon_team_id
      where s.edition = v_settings.edition), '[]'::jsonb),
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object(
        'team_id', t.id, 'project_name', coalesce(nullif(btrim(h.board_name), ''), t.project_name), 'plot', t.slot,
        'element', t.element, 'channel_id', t.discord_channel_id,
        'optout_at', q.optout_at, 'post_channel_id', q.post_channel_id, 'post_message_id', q.post_message_id
      ) order by t.slot)
      from public.elemental_teams t
      left join public.hackathon_event_teams h on h.id = t.hackathon_team_id
      left join public.elemental_qualifier_teams q on q.edition = t.edition and q.team_id = t.id
      where t.edition = v_settings.edition
        and t.status in ('channel_pending', 'active')
        and t.discord_channel_id is not null), '[]'::jsonb)
  );
end;
$$;

/**
 * Moves a live team of this guild's edition to a free slot (p_slot_id), or,
 * with p_slot_id null, to a new slot 5 minutes after the last slot of the room
 * that ends first (never sooner than the next 5-minute mark at least 2 minutes
 * away). Frees the team's old slot and clears its "not going onsite". One move
 * at a time per edition (advisory lock). Raises el:team_not_found,
 * el:qualifier_not_set, el:slot_not_found, el:slot_taken or el:slot_past.
 * Returns the team's slot: {slot_id, room, starts_at, changed}.
 */
create or replace function public.elemental_bot_qualifier_move(p_guild_id text, p_actor text, p_team_id uuid, p_slot_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_edition text := v_settings.edition;
  v_slot public.elemental_qualifier_slots;
  v_room smallint;
  v_start timestamptz;
  v_soonest timestamptz := to_timestamp(ceil(extract(epoch from now() + interval '2 minutes') / 300) * 300);
begin
  if not exists (
    select 1 from public.elemental_teams t
    where t.id = p_team_id and t.edition = v_edition and t.status in ('channel_pending', 'active')
  ) then
    raise exception 'el:team_not_found';
  end if;

  perform pg_advisory_xact_lock(hashtext('elemental_qualifier:' || v_edition));

  if p_slot_id is null then
    select s.room, max(s.starts_at) + interval '5 minutes' into v_room, v_start
    from public.elemental_qualifier_slots s
    where s.edition = v_edition
    group by s.room
    order by max(s.starts_at), s.room
    limit 1;
    if v_room is null then
      raise exception 'el:qualifier_not_set';
    end if;
    v_start := greatest(v_start, v_soonest);
    insert into public.elemental_qualifier_slots (edition, room, starts_at)
    values (v_edition, v_room, v_start)
    returning id into p_slot_id;
  end if;

  select * into v_slot from public.elemental_qualifier_slots s
  where s.id = p_slot_id and s.edition = v_edition
  for update;
  if not found or v_slot.is_break then
    raise exception 'el:slot_not_found';
  end if;
  if v_slot.team_id = p_team_id then
    return jsonb_build_object('slot_id', v_slot.id, 'room', v_slot.room, 'starts_at', v_slot.starts_at, 'changed', false);
  end if;
  if v_slot.team_id is not null then
    raise exception 'el:slot_taken';
  end if;
  if v_slot.starts_at <= now() + interval '1 minute' then
    raise exception 'el:slot_past';
  end if;

  update public.elemental_qualifier_slots
  set team_id = null, claimed_by = null, reminded_at = null, updated_at = now()
  where edition = v_edition and team_id = p_team_id;

  update public.elemental_qualifier_slots
  set team_id = p_team_id, claimed_by = p_actor, reminded_at = null, updated_at = now()
  where id = v_slot.id;

  insert into public.elemental_qualifier_teams (edition, team_id)
  values (v_edition, p_team_id)
  on conflict (edition, team_id) do update set optout_at = null, optout_by = null, updated_at = now();

  return jsonb_build_object('slot_id', v_slot.id, 'room', v_slot.room, 'starts_at', v_slot.starts_at, 'changed', true);
end;
$$;

/**
 * A live team says it is not going onsite: its slot (if any) is freed and the
 * time and the person are kept. Returns the freed slot {room, starts_at}, or
 * null when it had none.
 */
create or replace function public.elemental_bot_qualifier_optout(p_guild_id text, p_actor text, p_team_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_edition text := v_settings.edition;
  v_freed jsonb;
begin
  if not exists (
    select 1 from public.elemental_teams t
    where t.id = p_team_id and t.edition = v_edition and t.status in ('channel_pending', 'active')
  ) then
    raise exception 'el:team_not_found';
  end if;

  perform pg_advisory_xact_lock(hashtext('elemental_qualifier:' || v_edition));

  with freed as (
    update public.elemental_qualifier_slots
    set team_id = null, claimed_by = null, reminded_at = null, updated_at = now()
    where edition = v_edition and team_id = p_team_id
    returning room, starts_at
  )
  select jsonb_build_object('room', room, 'starts_at', starts_at) into v_freed from freed limit 1;

  insert into public.elemental_qualifier_teams (edition, team_id, optout_at, optout_by)
  values (v_edition, p_team_id, now(), p_actor)
  on conflict (edition, team_id) do update set optout_at = now(), optout_by = p_actor, updated_at = now();

  return v_freed;
end;
$$;

/** Remembers the bot's slot post in a team's channel. Returns whether the team is live in this edition. */
create or replace function public.elemental_bot_qualifier_set_post(p_guild_id text, p_team_id uuid, p_channel_id text, p_message_id text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
begin
  if not exists (
    select 1 from public.elemental_teams t
    where t.id = p_team_id and t.edition = v_settings.edition and t.status in ('channel_pending', 'active')
  ) then
    return false;
  end if;
  insert into public.elemental_qualifier_teams (edition, team_id, post_channel_id, post_message_id)
  values (v_settings.edition, p_team_id, p_channel_id, p_message_id)
  on conflict (edition, team_id) do update
    set post_channel_id = excluded.post_channel_id, post_message_id = excluded.post_message_id, updated_at = now();
  return true;
end;
$$;

/** Marks slots of this guild's edition as reminded. Returns rows written. */
create or replace function public.elemental_bot_qualifier_mark_reminded(p_guild_id text, p_slot_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_count integer;
begin
  update public.elemental_qualifier_slots
  set reminded_at = now()
  where edition = v_settings.edition and id = any (coalesce(p_slot_ids, '{}'::uuid[])) and reminded_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.elemental_bot_qualifier_board(text) from public, anon, authenticated;
revoke all on function public.elemental_bot_qualifier_move(text, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.elemental_bot_qualifier_optout(text, text, uuid) from public, anon, authenticated;
revoke all on function public.elemental_bot_qualifier_set_post(text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.elemental_bot_qualifier_mark_reminded(text, uuid[]) from public, anon, authenticated;
grant execute on function public.elemental_bot_qualifier_board(text) to service_role, elemental_bot;
grant execute on function public.elemental_bot_qualifier_move(text, text, uuid, uuid) to service_role, elemental_bot;
grant execute on function public.elemental_bot_qualifier_optout(text, text, uuid) to service_role, elemental_bot;
grant execute on function public.elemental_bot_qualifier_set_post(text, uuid, text, text) to service_role, elemental_bot;
grant execute on function public.elemental_bot_qualifier_mark_reminded(text, uuid[]) to service_role, elemental_bot;
