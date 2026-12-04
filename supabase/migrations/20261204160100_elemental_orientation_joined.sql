-- Elemental orientation form, two more questions (Angpao, 2026-12-04):
-- "เข้า Discord ยัง" and "เข้า LINE OpenChat ยัง". Follows
-- 20261204160000_elemental_orientation_answers.sql (first applied to
-- production as 20261204120000, before a rename to sort after main), so this
-- file only adds.
--
-- Nullable: rows saved before these questions have none. The form requires
-- an answer from now on (zod in lib/hackathon/elemental/orientation-form.ts).
-- RLS and grants are the table's own, unchanged.
--
-- Prod-first apply (AGENTS.md): additive and idempotent, safe to run twice.

alter table public.hackathon_orientation_answers
  add column if not exists discord_joined text,
  add column if not exists line_openchat_joined text;

alter table public.hackathon_orientation_answers
  drop constraint if exists hackathon_orientation_answers_discord_joined;
alter table public.hackathon_orientation_answers
  add constraint hackathon_orientation_answers_discord_joined
  check (discord_joined is null or discord_joined in ('yes', 'no'));

alter table public.hackathon_orientation_answers
  drop constraint if exists hackathon_orientation_answers_line_openchat_joined;
alter table public.hackathon_orientation_answers
  add constraint hackathon_orientation_answers_line_openchat_joined
  check (line_openchat_joined is null or line_openchat_joined in ('yes', 'no'));
