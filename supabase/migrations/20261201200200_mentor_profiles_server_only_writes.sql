-- mentor_profiles: only the server writes mentor rows, and client roles read
-- only the public card columns.
--
-- Callers checked on 2026-12-01: every read and write of mentor_profiles in
-- the web app (lib/hackathon/mentor-db.ts, app/api/hackathon/mentor/**,
-- app/api/hackathon/student/**, app/api/admin/hackathon/mentors/**) uses the
-- service role, which keeps full access. ps_app reaches mentors only through
-- those web API routes. The bot does not read this table.
--
-- Additive and idempotent: safe to run twice.

begin;

revoke insert, update, delete, truncate on public.mentor_profiles from anon, authenticated;

revoke select on public.mentor_profiles from anon, authenticated;

grant select (
  id,
  full_name,
  profession,
  institution,
  bio,
  photo_url,
  session_type,
  is_approved,
  is_accepting_bookings,
  instagram_url,
  linkedin_url,
  website_url,
  created_at,
  updated_at
) on public.mentor_profiles to anon, authenticated;

commit;

-- After `supabase db push`, check (read-only):
--   select has_table_privilege('authenticated', 'public.mentor_profiles', 'UPDATE');            -- false
--   select has_column_privilege('anon', 'public.mentor_profiles', 'password_hash', 'SELECT');  -- false
--   select has_column_privilege('anon', 'public.mentor_profiles', 'full_name', 'SELECT');      -- true
-- Then: Admin, Hackathon, Mentors loads and approve works; a mentor can log in
-- and toggle availability; a student can see mentor slots and book.
--
-- Rollback (run by hand if a client read or write breaks):
-- grant select, insert, update, delete on public.mentor_profiles to anon, authenticated;
