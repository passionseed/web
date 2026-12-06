-- Request for Winners applications (Big, 2026-12-06: "make form works").
--
-- Contest winners apply on the public form at /rfw (no login). Written only by
-- POST /api/rfw/apply with the service role; read only by the admin page
-- /admin/hackathon/rfw. One row per email: a repeat submission only counts
-- itself (submissions + 1) and never overwrites the row, because an anonymous
-- request can't prove it comes from the same person.
--
-- Applicants are mostly minors: school-stage applicants give a parent's name
-- and phone and tick that the parent knows. RLS on, no grants to anon,
-- authenticated or elemental_bot, so only the service role reads or writes.
--
-- Additive and idempotent: production is the first database to run this.

create table if not exists public.rfw_applications (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 120),
  full_name text not null check (char_length(full_name) between 2 and 80),
  nickname text check (nickname is null or char_length(nickname) <= 30),
  stage text not null check (stage in ('m1-3', 'm4', 'm5', 'm6', 'vocational', 'university', 'other')),
  school text not null check (char_length(school) between 2 and 120),
  phone text check (phone is null or char_length(phone) <= 20),
  contest_name text not null check (char_length(contest_name) between 2 and 150),
  award text not null check (char_length(award) between 1 and 80),
  win_year text not null check (win_year in ('2569', '2568', '2567', 'older')),
  proof_url text check (proof_url is null or char_length(proof_url) <= 500),
  -- 5 means five or more.
  team_size smallint not null check (team_size between 1 and 5),
  project text not null check (char_length(project) between 10 and 800),
  business text not null check (char_length(business) between 10 and 800),
  parent_name text check (parent_name is null or char_length(parent_name) <= 80),
  parent_phone text check (parent_phone is null or char_length(parent_phone) <= 20),
  parent_aware boolean not null default false,
  consent boolean not null check (consent),
  source text check (source is null or char_length(source) <= 80),
  -- Set by staff while reviewing.
  status text not null default 'new' check (status in ('new', 'shortlisted', 'accepted', 'declined')),
  submissions int not null default 1 check (submissions > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists rfw_applications_email_uidx on public.rfw_applications (email);
create index if not exists rfw_applications_created_idx on public.rfw_applications (created_at desc);

alter table public.rfw_applications enable row level security;

revoke all on table public.rfw_applications from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'elemental_bot') then
    execute 'revoke all on table public.rfw_applications from elemental_bot';
  end if;
end $$;
grant all on table public.rfw_applications to service_role;

comment on table public.rfw_applications is
  'Request for Winners applications from /rfw. Service role only (RLS on, no grants); contact details of minors and their parents.';
