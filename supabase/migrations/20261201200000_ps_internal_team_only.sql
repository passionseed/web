-- Internal team tool (/ps projects, tasks and cross-team requests): team only.
--
-- ps_projects is already limited to the passion-seed-team role. This adds one
-- RESTRICTIVE policy each on ps_project_members, ps_requests and ps_tasks with
-- the same role check. Restrictive policies are ANDed with the existing
-- permissive ones, so every current rule still applies and now also requires
-- the role. Checked on production on 2026-12-01 (counts only): every project
-- member and every request creator already holds the role, so no current user
-- loses access. Server code using the service role bypasses RLS as before.
--
-- Additive and idempotent: safe to run twice.

-- Scoped to authenticated: user_roles is readable only by signed-in users, so a
-- restrictive policy for anon would turn anon's empty results into
-- "permission denied for table user_roles". anon is already denied by the
-- existing permissive policies.
--
begin;

drop policy if exists ps_project_members_team_only on public.ps_project_members;
create policy ps_project_members_team_only on public.ps_project_members
  as restrictive
  for all
  to authenticated
  using (
    exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role = 'passion-seed-team'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role = 'passion-seed-team'
    )
  );

drop policy if exists ps_requests_team_only on public.ps_requests;
create policy ps_requests_team_only on public.ps_requests
  as restrictive
  for all
  to authenticated
  using (
    exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role = 'passion-seed-team'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role = 'passion-seed-team'
    )
  );

drop policy if exists ps_tasks_team_only on public.ps_tasks;
create policy ps_tasks_team_only on public.ps_tasks
  as restrictive
  for all
  to authenticated
  using (
    exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role = 'passion-seed-team'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role = 'passion-seed-team'
    )
  );

commit;

-- After `supabase db push`, check (read-only):
--   select tablename, policyname, permissive from pg_policies
--   where policyname like 'ps\_%\_team_only';
-- expect three rows, permissive = 'RESTRICTIVE'. Then open /ps/projects as a
-- team member and confirm projects, tasks and requests still load.
--
-- Rollback (run by hand if team members lose access):
-- begin;
-- drop policy if exists ps_project_members_team_only on public.ps_project_members;
-- drop policy if exists ps_requests_team_only on public.ps_requests;
-- drop policy if exists ps_tasks_team_only on public.ps_tasks;
-- commit;
