-- Elemental Instagram Story proofs are checked by staff before they unlock
-- anything (Big, 2026-12-01: "proof is reviewed by staff, never auto-trusted").
--
-- Until now a new proof unlocked every team-name style straight away and staff
-- could only revoke it. From this migration a proof unlocks only once a staff
-- member approves it on /admin/hackathon/registrations:
--   uploaded            -> pending  (approved_at null, revoked_at null)
--   staff approve       -> approved (approved_at set): the team's styles unlock
--   staff reject/revoke -> revoked  (revoked_at set, the file is deleted)
-- A new upload is a new screenshot nobody has checked, so it clears
-- approved_at again (the API refuses a new upload once a proof is approved).
--
-- Rows uploaded before this migration have no approved_at, so they wait for
-- staff like any new upload; nothing is approved by the migration itself.
--
-- RLS is unchanged: the table stays admin-only (policy from 20261128130000)
-- and the pages read it through service-role routes. Additive and idempotent:
-- safe to apply straight to production.

alter table public.hackathon_story_proofs
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by text;

-- The admin page's queue: proofs still waiting for a check.
create index if not exists hackathon_story_proofs_pending_idx
  on public.hackathon_story_proofs (event_slug, uploaded_at)
  where approved_at is null and revoked_at is null;

comment on column public.hackathon_story_proofs.approved_at is
  'When staff approved this screenshot. Only an approved, unrevoked proof unlocks the team''s name styles. A new upload clears it.';
comment on column public.hackathon_story_proofs.approved_by is
  'Who approved it: admin:<user id>.';

comment on table public.hackathon_story_proofs is
  'Elemental: one Instagram Story screenshot per sign-up (private bucket hackathon-story-proofs). Staff approve it before it unlocks every team-name style for the team. Deleted after Demo Day.';
