-- SHIFT High (PS-343): how each student is enrolled, marked by staff on
-- /admin/shift/high/students at orientation (Big, 21 Dec).
--   paid · free_contest (contest winner) · free_promo (promo video) · unpaid
-- Additive and idempotent. Service role only: RLS on with no policies, and no grants to anon or
-- authenticated. Students are mostly minors: the note is for staff and must hold no personal data.

create table if not exists public.shift_high_enrollments (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null check (status in ('paid', 'free_contest', 'free_promo', 'unpaid')),
  note text check (note is null or char_length(note) <= 300),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.shift_high_enrollments enable row level security;
revoke all on table public.shift_high_enrollments from anon, authenticated;

comment on table public.shift_high_enrollments is
  'SHIFT High: each student''s enrolment (paid, free for a contest or promo video, unpaid), set by staff. Service role only.';
