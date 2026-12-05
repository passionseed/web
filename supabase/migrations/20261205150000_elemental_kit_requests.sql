-- Elemental: AirGradient kit requests (Big, 2026-12-05).
--
-- AirGradient sent 5 kits (4 x Open Air outdoor, 1 x ONE indoor). Air-element
-- teams ask for one at /hackathon/elemental/airgradient until Sun 6 Dec 2026
-- 09:00 Bangkok; staff approve or decline at /admin/hackathon/elemental/kits,
-- and track which kit went to which team, its return, and the winners' kits.
--
-- Two tables, so the shipping address is never read with the proposal:
--   elemental_kit_requests  the proposal and its status, one per team
--   elemental_kit_shipping  recipient name, address and phone, one per request
--
-- Students are minors. Both tables have RLS on, no grants to anon,
-- authenticated or elemental_bot, and only an admin-only SELECT policy (as on
-- every elemental_* table): every read and write goes through server code with the
-- service role after an explicit check (the student's own paid team, or an
-- admin). The address is shown only on the admin list.
--
-- Retention: shipping rows are deleted once the kits are returned (staff run
-- the delete below by hand after the last return):
--   delete from public.elemental_kit_shipping s using public.elemental_kit_requests r
--    where s.request_id = r.id and r.returned_at is not null;
--
-- Additive and idempotent: CREATE TABLE / INDEX IF NOT EXISTS, constraints
-- inside the CREATE, RLS enable is a no-op when already on.

create table if not exists public.elemental_kit_requests (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  hackathon_team_id uuid not null references public.hackathon_event_teams (id) on delete cascade,
  registration_id uuid references public.hackathon_event_registrations (id) on delete set null,
  element text not null,
  kit_type text not null check (kit_type in ('outdoor', 'indoor')),
  why_problem text not null check (char_length(why_problem) between 1 and 1200),
  how_measure text not null check (char_length(how_measure) between 1 and 1200),
  data_in_prototype text not null check (char_length(data_in_prototype) between 1 and 800),
  board_url text check (board_url is null or char_length(board_url) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decided_at timestamptz,
  decided_by uuid,
  kit_unit text check (kit_unit is null or kit_unit in ('open_air_1', 'open_air_2', 'open_air_3', 'open_air_4', 'one_1')),
  lent_at timestamptz,
  returned_at timestamptz,
  winner boolean not null default false,
  discord_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint elemental_kit_requests_one_per_team unique (event_slug, hackathon_team_id)
);

-- One physical kit goes to one team.
create unique index if not exists elemental_kit_requests_kit_unit_idx
  on public.elemental_kit_requests (event_slug, kit_unit)
  where kit_unit is not null;

create index if not exists elemental_kit_requests_event_idx
  on public.elemental_kit_requests (event_slug, created_at);

create table if not exists public.elemental_kit_shipping (
  request_id uuid primary key references public.elemental_kit_requests (id) on delete cascade,
  recipient_name text not null check (char_length(recipient_name) between 1 and 120),
  address text not null check (char_length(address) between 1 and 500),
  phone text not null check (char_length(phone) between 1 and 20),
  created_at timestamptz not null default now()
);

alter table public.elemental_kit_requests enable row level security;
alter table public.elemental_kit_shipping enable row level security;

-- Same rules as every elemental_* table (supabase/tests/elemental/core/security.test.sql):
-- no grants to anon, authenticated or elemental_bot; service_role keeps access for
-- the server code; an admin-only SELECT policy (with no grant it opens nothing).
revoke all on table public.elemental_kit_requests from public, anon, authenticated, elemental_bot;
revoke all on table public.elemental_kit_shipping from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_kit_requests to service_role;
grant all on table public.elemental_kit_shipping to service_role;

drop policy if exists "admins read elemental_kit_requests" on public.elemental_kit_requests;
create policy "admins read elemental_kit_requests" on public.elemental_kit_requests for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));
drop policy if exists "admins read elemental_kit_shipping" on public.elemental_kit_shipping;
create policy "admins read elemental_kit_shipping" on public.elemental_kit_shipping for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.elemental_kit_requests is
  'Elemental AirGradient kit proposals, one per team. Service role only (RLS on, no grants, admin-only SELECT policy).';
comment on table public.elemental_kit_shipping is
  'Shipping name, address and phone for a kit request. Admin list only. Delete once the kit is returned.';
