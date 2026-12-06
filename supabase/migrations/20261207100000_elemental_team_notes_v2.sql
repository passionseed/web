-- Elemental team notes v2 (Big, 2026-12-07; Linear HAC-118). Builds on
-- 20261206200000_elemental_team_notes.sql (HAC-116).
--
-- 1. Two kinds of note: 'memo' (staff and mentors only) and 'team' (the team
--    reads it). Every v1 note was shown to the team (the v1 page showed the
--    team every note, under a warning to staff that the team reads them), so
--    existing rows become 'team': nothing that was private becomes readable.
--    New rows default to 'memo', so a writer that forgets the kind keeps the
--    note private. The web always sends the kind it was given.
-- 2. elemental_team_note_reads: when a team member last opened their notes
--    page, for the unread dot on the team's whiteboard. Ids and a time only.
-- 3. discord_posted_at on each note, and two bot functions for the team note
--    post in the team's own Discord channel (bot/src/elemental/features/
--    teamnotes.ts, off unless ELEMENTAL_TEAM_NOTES_POST=1). Both read only
--    kind = 'team'; a memo never leaves the database through them.
--
-- Same rules as every elemental_* table (supabase/tests/elemental/core/security.test.sql):
-- RLS on, no grants to anon, authenticated or elemental_bot, service_role
-- keeps access, admin-only SELECT policy. Nothing is added to any realtime
-- publication.
--
-- Additive and idempotent: ADD COLUMN IF NOT EXISTS, a guarded constraint,
-- CREATE TABLE / INDEX IF NOT EXISTS, policies dropped and recreated,
-- CREATE OR REPLACE FUNCTION.

alter table public.elemental_team_notes add column if not exists kind text not null default 'team';
-- From now on a note with no kind given is a memo (private).
alter table public.elemental_team_notes alter column kind set default 'memo';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'elemental_team_notes_kind_check' and conrelid = 'public.elemental_team_notes'::regclass
  ) then
    alter table public.elemental_team_notes
      add constraint elemental_team_notes_kind_check check (kind in ('memo', 'team'));
  end if;
end
$$;

alter table public.elemental_team_notes add column if not exists discord_posted_at timestamptz null;

create index if not exists elemental_team_notes_team_kind_idx
  on public.elemental_team_notes (hackathon_team_id, kind, created_at desc);

create table if not exists public.elemental_team_note_reads (
  hackathon_team_id uuid not null references public.hackathon_event_teams (id) on delete cascade,
  user_id uuid not null,
  last_read_at timestamptz not null default now(),
  primary key (hackathon_team_id, user_id)
);

alter table public.elemental_team_note_reads enable row level security;
revoke all on table public.elemental_team_note_reads from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_team_note_reads to service_role;

drop policy if exists "admins read elemental_team_note_reads" on public.elemental_team_note_reads;
create policy "admins read elemental_team_note_reads" on public.elemental_team_note_reads for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.elemental_team_note_reads is
  'When each team member last opened their Elemental team notes page (the whiteboard unread dot). Service role only.';
comment on column public.elemental_team_notes.kind is
  'memo: staff and mentors only, never shown to students. team: the team reads it. Defaults to memo.';

/**
 * Team notes the bot should post in each team's own channel: kind = 'team'
 * only, not yet posted, written in the last 12 hours (so switching the post
 * on never floods a channel with old notes), for live teams of this guild's
 * edition that have a channel. Oldest first, at most 50.
 */
create or replace function public.elemental_bot_team_notes_due(p_guild_id text, p_limit integer default 20)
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
    select n.id, n.kind, t.discord_channel_id, n.hackathon_team_id, n.body
    from public.elemental_team_notes n
    join public.elemental_teams t
      on t.hackathon_team_id = n.hackathon_team_id and t.edition = v_settings.edition
    where n.kind = 'team'
      and n.discord_posted_at is null
      and n.created_at > now() - interval '12 hours'
      and t.status in ('channel_pending', 'active')
      and t.discord_channel_id is not null
    order by n.created_at
    limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;

/** Marks team notes of this guild's edition as posted. Memos are never touched. Returns rows written. */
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
    and n.kind = 'team'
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
revoke all on function public.elemental_bot_team_notes_due(text, integer) from public, anon, authenticated;
revoke all on function public.elemental_bot_team_notes_mark(text, uuid[]) from public, anon, authenticated;
grant execute on function public.elemental_bot_team_notes_due(text, integer) to service_role, elemental_bot;
grant execute on function public.elemental_bot_team_notes_mark(text, uuid[]) to service_role, elemental_bot;
