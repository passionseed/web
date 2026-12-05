-- talent_profiles: client roles read only what the /talent page shows.
--
-- lib/talent.ts (the public /talent page) selects id, full_name, nickname,
-- age, school, track, tools, portfolio_links and verified, ordered by
-- created_at. Contact details stay with staff: app/admin/talent/actions.ts and
-- admin search read through the service role. The sign-up form only inserts
-- (no read-back), so it needs no SELECT grant.
--
-- Additive and idempotent: safe to run twice.

begin;

revoke select on public.talent_profiles from anon, authenticated;

grant select (
  id,
  full_name,
  nickname,
  age,
  school,
  track,
  tools,
  portfolio_links,
  verified,
  created_at
) on public.talent_profiles to anon, authenticated;

commit;

-- After `supabase db push`, check (read-only):
--   select has_column_privilege('anon', 'public.talent_profiles', 'phone', 'SELECT');      -- false
--   select has_column_privilege('anon', 'public.talent_profiles', 'full_name', 'SELECT');  -- true
-- Then open /talent: the verified profiles still show. Submit the talent form
-- once (or confirm a recent submission landed in Admin, Talent).
--
-- Rollback (run by hand if the page breaks):
-- grant select on public.talent_profiles to anon, authenticated;
