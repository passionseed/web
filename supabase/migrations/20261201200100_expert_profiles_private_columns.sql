-- expert_profiles: client roles can read only the public card columns.
--
-- anon and authenticated may select only the columns a public expert card
-- needs. The row policies are unchanged. Admin screens read the full row with
-- the service role after their own admin check (app/api/admin/experts/**, in
-- the same pull request), and the interview claim/submit routes already use the
-- service role. ps_app reads name, title and company only.
--
-- Merge the code first, then push this migration: before the code change the
-- admin expert queue reads through the admin's own session.
--
-- user_id stays readable: the mentor_sessions policy experts_view_own_sessions
-- looks up expert_profiles.user_id as the calling user, so without it every
-- signed-in query on mentor_sessions fails with "permission denied for table
-- expert_profiles" (SeedSettings, /api/mentor-sessions/*). It is an account
-- id, not contact data.
--
-- Additive and idempotent: safe to run twice.

begin;

revoke select on public.expert_profiles from anon, authenticated;

grant select (
  id,
  user_id,
  name,
  title,
  company,
  photo_url,
  field_category,
  linkedin_url,
  mentoring_preference,
  booking_url,
  status,
  contribution_mode,
  created_at,
  updated_at
) on public.expert_profiles to anon, authenticated;

commit;

-- After `supabase db push`, check (read-only):
--   select has_column_privilege('anon', 'public.expert_profiles', 'email', 'SELECT');  -- false
--   select has_column_privilege('anon', 'public.expert_profiles', 'name', 'SELECT');   -- true
-- Then open Admin, Experts, and confirm the queue and one expert's detail load.
--
-- Rollback (run by hand if a client read breaks):
-- grant select on public.expert_profiles to anon, authenticated;
