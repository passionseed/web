-- SHIFT High interest: students who scan the QR on a SHIFT High slide and
-- leave their contact so staff can follow up. Nobody pays here.
-- Additive and idempotent: production is the first database to run this.
-- Written only by /api/shift/high-interest with the service role; read only by
-- /api/admin/shift/high-interest. RLS on with no policies keeps anon/authenticated out.

create table if not exists public.shift_high_interest (
  -- The form picks the id, so a double tap or a retry is the same row.
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 80),
  team_name text not null check (char_length(team_name) between 1 and 80),
  -- Thai number, digits only, leading 0.
  phone text not null check (phone ~ '^0[0-9]{8,9}$'),
  line_id text not null check (char_length(line_id) between 1 and 50),
  reason text not null check (char_length(reason) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists shift_high_interest_created_idx on public.shift_high_interest (created_at desc);

alter table public.shift_high_interest enable row level security;
revoke all on table public.shift_high_interest from anon, authenticated;

comment on table public.shift_high_interest is
  'SHIFT High interest sign-ups from the QR form. Service role only; contains contact details of possible minors.';
