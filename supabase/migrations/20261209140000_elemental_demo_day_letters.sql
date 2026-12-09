-- Elemental: Demo Day invitation letters (หนังสือเชิญ) for schools (Angpao, 2026-12-09).
--
-- When a student asks for a letter on the Demo Day form, the web gives it a number
-- (PS-ELM 027 onwards) and keeps what it says. The PDF is drawn on request from this
-- row and the settings, so a fixed school name or a newly uploaded signature shows in
-- every later copy. The bot DMs each student their letter once it is signed (a
-- signature uploaded on /admin/hackathon/demo-day), and again if the letter changes.
--
-- Same rules as every elemental_* table: RLS on, no grants to anon, authenticated or
-- elemental_bot, an admin-only SELECT policy. The bot reaches letters only through
-- the web (x-elemental-qa-secret), never the database.
--
-- Retention: delete with the answers after 31 Mar 2027:
--   delete from public.elemental_demo_day_letters where edition = 'elemental-2026';
--
-- Additive and idempotent.

create table if not exists public.elemental_demo_day_letters (
  id uuid primary key default gen_random_uuid(),
  edition text not null references public.elemental_editions (key),
  registration_member_id uuid not null references public.hackathon_event_registration_members (id) on delete cascade,
  number integer not null check (number between 1 and 9999),
  school text not null check (char_length(school) between 1 and 200),
  full_name_th text not null check (char_length(full_name_th) between 1 and 200),
  team_name text not null check (char_length(team_name) between 1 and 200),
  -- Bumped when what the letter says changes, so the bot sends the new copy.
  version integer not null default 1,
  issued_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Discord delivery: the version last sent, a short claim so two bots never send at once, and the outcome.
  sent_version integer not null default 0,
  send_claimed_at timestamptz,
  sent_at timestamptz,
  send_outcome text check (send_outcome is null or send_outcome in ('sent', 'closed', 'failed', 'no_discord')),
  constraint elemental_demo_day_letters_number_key unique (edition, number),
  constraint elemental_demo_day_letters_member_key unique (edition, registration_member_id)
);

-- One row per edition: who signs and how the letter reads.
create table if not exists public.elemental_demo_day_letter_settings (
  edition text primary key references public.elemental_editions (key),
  signer_name text not null default '' check (char_length(signer_name) <= 120),
  signer_title text not null default '' check (char_length(signer_title) <= 120),
  org_name text not null default 'PassionSeed' check (char_length(org_name) <= 120),
  org_address text not null default '' check (char_length(org_address) <= 400),
  contact text not null default 'events@passionseed.org' check (char_length(contact) <= 200),
  signature_path text,
  stamp_path text,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

alter table public.elemental_demo_day_letters enable row level security;
alter table public.elemental_demo_day_letter_settings enable row level security;

revoke all on table public.elemental_demo_day_letters from public, anon, authenticated, elemental_bot;
revoke all on table public.elemental_demo_day_letter_settings from public, anon, authenticated, elemental_bot;
grant all on table public.elemental_demo_day_letters to service_role;
grant all on table public.elemental_demo_day_letter_settings to service_role;

drop policy if exists "admins read elemental_demo_day_letters" on public.elemental_demo_day_letters;
create policy "admins read elemental_demo_day_letters" on public.elemental_demo_day_letters for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));
drop policy if exists "admins read elemental_demo_day_letter_settings" on public.elemental_demo_day_letter_settings;
create policy "admins read elemental_demo_day_letter_settings" on public.elemental_demo_day_letter_settings for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

-- The signature and stamp images. Private: read only by the service role when drawing a letter.
insert into storage.buckets (id, name, public)
values ('hackathon-demo-day-letters', 'hackathon-demo-day-letters', false)
on conflict (id) do nothing;

comment on table public.elemental_demo_day_letters is
  'Elemental Demo Day invitation letters for schools, one per student. Service role only. Delete after 31 Mar 2027.';
comment on table public.elemental_demo_day_letter_settings is
  'Elemental Demo Day letter signer and sender details. Service role only.';
