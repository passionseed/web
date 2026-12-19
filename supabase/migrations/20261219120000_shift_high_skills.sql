-- SHIFT High skill tree and map.
-- The skills and stations themselves live in code (lib/content/shift-high); these
-- tables only hold what changes per student:
--   shift_high_skill_grants: a mentor grants a student a level of a skill, with the evidence seen.
--   shift_high_map_positions: the station a student's ship is at on the map.
-- Additive and idempotent: production is the first database to run this.
-- Written and read only by server code with the service role, after checking who
-- is calling (app/shift-high/actions.ts). RLS on with no policies keeps anon and
-- authenticated out. Students are mostly minors: evidence notes must not hold
-- personal data.

create table if not exists public.shift_high_skill_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- A skill id from lib/content/shift-high/skills.ts.
  skill_id text not null check (skill_id ~ '^[a-z0-9-]{2,60}$'),
  level smallint not null check (level between 1 and 6),
  -- What the mentor saw: a link, a count, a quote. No names or contacts.
  evidence text not null check (char_length(evidence) between 1 and 500),
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users (id) on delete set null
);

-- One live grant per student, skill and level.
create unique index if not exists shift_high_skill_grants_live_uidx
  on public.shift_high_skill_grants (user_id, skill_id, level)
  where revoked_at is null;

create index if not exists shift_high_skill_grants_user_idx
  on public.shift_high_skill_grants (user_id, created_at desc);

alter table public.shift_high_skill_grants enable row level security;
revoke all on table public.shift_high_skill_grants from anon, authenticated;

comment on table public.shift_high_skill_grants is
  'SHIFT High: skill levels mentors granted to students, with evidence. Service role only; students are mostly minors.';

create table if not exists public.shift_high_map_positions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Map station 1 to 12 (lib/content/shift-high/stations.ts).
  station smallint not null check (station between 1 and 12),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.shift_high_map_positions enable row level security;
revoke all on table public.shift_high_map_positions from anon, authenticated;

comment on table public.shift_high_map_positions is
  'SHIFT High: the map station each student''s ship is at. Service role only.';

-- Who may see a student's skill tree, picked by the student (Big, 19 Dec).
--   mentors: only the student and mentors (the default).
--   link:    anyone with the student's link (/shift-high/u/<user id>).
-- A "team" option arrives with SHIFT High teams (PS-343).
create table if not exists public.shift_high_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tree_visibility text not null default 'mentors' check (tree_visibility in ('mentors', 'link')),
  updated_at timestamptz not null default now()
);

alter table public.shift_high_profiles enable row level security;
revoke all on table public.shift_high_profiles from anon, authenticated;

comment on table public.shift_high_profiles is
  'SHIFT High: each student''s choice of who may see their skill tree. Service role only.';
