-- Elemental team notes v2 (Big, 2026-12-07; Linear HAC-118). Builds on
-- 20261206200000_elemental_team_notes.sql (HAC-116).
--
-- 1. Memos live in their own table, elemental_team_memos: staff and mentors
--    only. elemental_team_notes stays what it always was, notes the team
--    reads (every v1 note was shown to the team, so nothing moves). A memo is
--    never in a table any student path reads, so no deploy order, rollback,
--    PR preview against this database or old code can show one to a student.
-- 2. elemental_team_note_reads: when a team member last saw their notes, for
--    the unread pill on the team's whiteboard. Ids and a time only.
-- 3. elemental_team_notes.discord_posted_at, and two bot functions for the
--    team note post in the team's own Discord channel (bot/src/elemental/
--    features/teamnotes.ts, off unless ELEMENTAL_TEAM_NOTES_POST=1). They read
--    elemental_team_notes only, never elemental_team_memos.
--
-- Same rules as every elemental_* table (supabase/tests/elemental/core/security.test.sql):
-- RLS on, no grants to anon, authenticated or elemental_bot, service_role
-- keeps access, admin-only SELECT policy. Nothing is added to any realtime
-- publication.
--
-- Additive and idempotent: ADD COLUMN IF NOT EXISTS, CREATE TABLE / INDEX IF
-- NOT EXISTS, policies dropped and recreated, CREATE OR REPLACE FUNCTION.

create table if not exists public.elemental_team_memos (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  hackathon_team_id uuid not null references public.hackathon_event_teams (id) on delete cascade,
  author_user_id uuid not null,
  author_name text not null check (char_length(author_name) between 1 and 80),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists elemental_team_memos_team_idx
  on public.elemental_team_memos (hackathon_team_id, created_at desc);

create table if not exists public.elemental_team_note_reads (
  hackathon_team_id uuid not null references public.hackathon_event_teams (id) on delete cascade,
  user_id uuid not null,
  last_read_at timestamptz not null default now(),
  primary key (hackathon_team_id, user_id)
);

alter table public.elemental_team_notes add column if not exists discord_posted_at timestamptz null;

alter table public.elemental_team_memos enable row level security;
alter table public.elemental_team_note_reads enable row level security;

revoke all on table public.elemental_team_memos from public, anon, authenticated, elemental_bot;
revoke all on table public.elemental_team_note_reads from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_team_memos to service_role;
grant all on table public.elemental_team_note_reads to service_role;

drop policy if exists "admins read elemental_team_memos" on public.elemental_team_memos;
create policy "admins read elemental_team_memos" on public.elemental_team_memos for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));
drop policy if exists "admins read elemental_team_note_reads" on public.elemental_team_note_reads;
create policy "admins read elemental_team_note_reads" on public.elemental_team_note_reads for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.elemental_team_memos is
  'Elemental staff-only memos on a team: staff and mentors read them, students never. Service role only.';
comment on table public.elemental_team_note_reads is
  'When each team member last saw their Elemental team notes (the whiteboard unread pill). Service role only.';

/**
 * Team notes the bot should post in each team's own channel: not yet posted,
 * at least 2 minutes old (so a writer can still delete a mis-sent note), newer
 * than p_since (when the bot switched the post on) and than 12 hours, for live
 * teams of this guild's edition that have a channel. Oldest first, at most 50.
 * Reads elemental_team_notes only: memos are in another table.
 */
create or replace function public.elemental_bot_team_notes_due(
  p_guild_id text, p_since timestamptz default null, p_limit integer default 20)
returns table (note_id uuid, kind text, channel_id text, hackathon_team_id uuid, body text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
begin
  return query
    select n.id, 'team'::text, t.discord_channel_id, n.hackathon_team_id, n.body
    from public.elemental_team_notes n
    join public.elemental_teams t
      on t.hackathon_team_id = n.hackathon_team_id and t.edition = v_settings.edition
    where n.discord_posted_at is null
      and n.created_at > greatest(coalesce(p_since, '-infinity'::timestamptz), now() - interval '12 hours')
      and n.created_at < now() - interval '2 minutes'
      and t.status in ('channel_pending', 'active')
      and t.discord_channel_id is not null
    order by n.created_at
    limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;

/** Marks team notes of this guild's edition as posted. Returns rows written. */
create or replace function public.elemental_bot_team_notes_mark(p_guild_id text, p_note_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  v_count integer;
begin
  update public.elemental_team_notes n
  set discord_posted_at = now()
  where n.id = any (coalesce(p_note_ids, '{}'::uuid[]))
    and n.discord_posted_at is null
    and exists (
      select 1 from public.elemental_teams t
      where t.hackathon_team_id = n.hackathon_team_id and t.edition = v_settings.edition
    );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- As every elemental_bot_* function: the bot role and service_role, never PUBLIC, anon or authenticated.
revoke all on function public.elemental_bot_team_notes_due(text, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.elemental_bot_team_notes_mark(text, uuid[]) from public, anon, authenticated;
grant execute on function public.elemental_bot_team_notes_due(text, timestamptz, integer) to service_role, elemental_bot;
grant execute on function public.elemental_bot_team_notes_mark(text, uuid[]) to service_role, elemental_bot;
