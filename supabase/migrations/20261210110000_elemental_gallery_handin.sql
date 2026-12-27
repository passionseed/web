-- Elemental hand-in becomes a gallery entry (Angpao, 2026-12-10): the team's
-- element as its track, a problem and solution in Thai (English optional), a
-- cover image, 1 to 4 screenshots and a video uploaded to Backblaze B2.
-- project_name, description (the Thai solution), video_url and prototype_url
-- keep their meaning, so judging reads the same columns as before.
-- is_published stays false until staff approve an entry for the public gallery.
-- Additive and idempotent: every new column is nullable or has a default.

alter table public.hackathon_event_handins
  add column if not exists element text,
  add column if not exists project_name_en text,
  add column if not exists problem_th text,
  add column if not exists problem_en text,
  add column if not exists solution_en text,
  add column if not exists cover_image_url text,
  add column if not exists screenshot_urls text[] not null default '{}',
  add column if not exists video_key text,
  add column if not exists is_published boolean not null default false,
  add column if not exists published_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'hackathon_event_handins_element_check'
  ) then
    alter table public.hackathon_event_handins
      add constraint hackathon_event_handins_element_check
      check (element is null or element in ('water', 'earth', 'air', 'fire', 'aether'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'hackathon_event_handins_screenshots_check'
  ) then
    alter table public.hackathon_event_handins
      add constraint hackathon_event_handins_screenshots_check
      check (cardinality(screenshot_urls) <= 4);
  end if;
end $$;
