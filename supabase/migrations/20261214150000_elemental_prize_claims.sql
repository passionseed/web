-- Elemental: AirGradient prize claims (Big, 2026-12-14).
--
-- AirGradient gives 5 monitors (4 x Open Air outdoor, 1 x ONE indoor) to the
-- 5 prize teams. Each team either claims its monitor (staff ship it, so the
-- answer holds delivery details) or turns it down for 25 USD of Claude API
-- credit (the answer holds one email; the key itself is never stored here).
-- Teams answer at /hackathon/elemental/airgradient/claim until the deadline in
-- lib/hackathon/elemental/airgradient-prizes.ts; staff read the answers and
-- mark shipping at /admin/hackathon/elemental/kits.
--
-- One row per team: any paid member of a prize team may write or change it.
--
-- Students are minors. RLS on, no grants to anon, authenticated or
-- elemental_bot, and only an admin-only SELECT policy (as on every
-- elemental_* table): every read and write goes through server code with the
-- service role after an explicit check. The team page reads only the choice
-- and timestamps; delivery details and the email show on the admin list only.
--
-- Retention: once the monitors are shipped and the credits sent, staff clear
-- the contact fields by hand:
--   update public.elemental_prize_claims
--      set recipient_name = null, phone = null, address = null, postal_code = null,
--          note = null, credit_email = null, cleared_at = now()
--    where shipped_at is not null or choice = 'credit';
--
-- Additive and idempotent: CREATE TABLE / INDEX IF NOT EXISTS, constraints
-- inside the CREATE, RLS enable is a no-op when already on.

create table if not exists public.elemental_prize_claims (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  hackathon_team_id uuid not null references public.hackathon_event_teams (id) on delete cascade,
  -- Who last saved the answer (a paid member of the team).
  registration_id uuid references public.hackathon_event_registrations (id) on delete set null,
  choice text not null check (choice in ('monitor', 'credit')),
  recipient_name text check (recipient_name is null or char_length(recipient_name) between 1 and 120),
  phone text check (phone is null or char_length(phone) between 1 and 20),
  address text check (address is null or char_length(address) between 1 and 500),
  postal_code text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  note text check (note is null or char_length(note) between 1 and 300),
  credit_email text check (credit_email is null or char_length(credit_email) between 3 and 254),
  shipped_at timestamptz,
  shipped_by uuid,
  cleared_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint elemental_prize_claims_one_per_team unique (event_slug, hackathon_team_id),
  -- A monitor answer carries delivery details and no email; a credit answer the reverse.
  -- cleared_at lets staff blank the contact fields after shipping without breaking this.
  constraint elemental_prize_claims_fields_match check (
    cleared_at is not null
    or (choice = 'monitor' and recipient_name is not null and phone is not null and address is not null
        and postal_code is not null and credit_email is null)
    or (choice = 'credit' and credit_email is not null and recipient_name is null and phone is null
        and address is null and postal_code is null and note is null)
  ),
  constraint elemental_prize_claims_shipped_monitor check (shipped_at is null or choice = 'monitor')
);

create index if not exists elemental_prize_claims_event_idx
  on public.elemental_prize_claims (event_slug, created_at);

alter table public.elemental_prize_claims enable row level security;

-- Same rules as every elemental_* table (supabase/tests/elemental/core/security.test.sql).
revoke all on table public.elemental_prize_claims from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_prize_claims to service_role;

drop policy if exists "admins read elemental_prize_claims" on public.elemental_prize_claims;
create policy "admins read elemental_prize_claims" on public.elemental_prize_claims for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

comment on table public.elemental_prize_claims is
  'Elemental AirGradient prize answers, one per prize team: monitor (with delivery details) or Claude API credit (with one email). Service role only (RLS on, no grants, admin-only SELECT policy). Clear contact fields after shipping.';
