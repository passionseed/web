-- Request for Winners (SHIFT High) journey: where each sign-up came from, and
-- where it is now (contacted, waiting for payment, paid ...), so the admin page
-- can count paid members by source.
-- Additive and idempotent: production is the first database to run this.
-- Every new column is nullable or has a default; the table keeps RLS on with no
-- policies (service role only), as set in 20261210180000_shift_high_interest.sql.

alter table public.shift_high_interest
  add column if not exists form_name text,
  -- Latest touch before the sign-up (this browser tab).
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_term text,
  add column if not exists referrer_host text,
  add column if not exists in_app text,
  add column if not exists landing_path text,
  -- First touch ever seen in this browser.
  add column if not exists first_utm_source text,
  add column if not exists first_utm_medium text,
  add column if not exists first_utm_campaign text,
  add column if not exists first_referrer_host text,
  add column if not exists first_seen_at timestamptz,
  -- Staff follow-up.
  add column if not exists status text not null default 'new',
  add column if not exists status_changed_at timestamptz,
  add column if not exists paid_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'shift_high_interest_status_check'
      and conrelid = 'public.shift_high_interest'::regclass
  ) then
    alter table public.shift_high_interest
      add constraint shift_high_interest_status_check
      check (status in ('new', 'contacted', 'awaiting_payment', 'paid', 'free', 'declined'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'shift_high_interest_attribution_len_check'
      and conrelid = 'public.shift_high_interest'::regclass
  ) then
    alter table public.shift_high_interest
      add constraint shift_high_interest_attribution_len_check
      check (
        coalesce(char_length(form_name), 0) <= 20
        and coalesce(char_length(utm_source), 0) <= 80
        and coalesce(char_length(utm_medium), 0) <= 80
        and coalesce(char_length(utm_campaign), 0) <= 80
        and coalesce(char_length(utm_content), 0) <= 80
        and coalesce(char_length(utm_term), 0) <= 80
        and coalesce(char_length(referrer_host), 0) <= 100
        and coalesce(char_length(in_app), 0) <= 20
        and coalesce(char_length(landing_path), 0) <= 120
        and coalesce(char_length(first_utm_source), 0) <= 80
        and coalesce(char_length(first_utm_medium), 0) <= 80
        and coalesce(char_length(first_utm_campaign), 0) <= 80
        and coalesce(char_length(first_referrer_host), 0) <= 100
      );
  end if;
end $$;

create index if not exists shift_high_interest_status_idx on public.shift_high_interest (status);

alter table public.shift_high_interest enable row level security;
revoke all on table public.shift_high_interest from anon, authenticated;
