#!/usr/bin/env bash
# Applies the Elemental consent re-check migration (20261201230500) to a
# throwaway Postgres cluster and checks it in two orders, since 205000 may or
# may not have run when it does:
#   - in order: the earlier hackathon_event migrations, 205000 (with a stale
#     research yes on a group row, as if the guard had been off), then 230500
#     twice. The stale yes is cleared and the second run changes nothing.
#   - 230500 first, then 205000: same end state.
# In both it checks that:
#   - a sign-up that becomes a group (member_count, or a member row added or
#     moved onto it) loses every student research yes, whoever made the change,
#   - a group can't take a new yes, counting member rows too,
#   - a yes left on a group row never blocks a withdrawal: it is cleared,
#   - the Discord link states and email code challenges grant anon and
#     authenticated nothing, and the service role select, insert, update and
#     delete.
#
# Supabase's pieces the migrations lean on (the three API roles, auth.users,
# auth.uid(), storage.buckets, user_roles) are stubbed. Never touches the
# linked Supabase project or any existing database.
#
#   supabase/tests/elemental/consent-recheck-migration.sh
#   PG_BIN=/usr/lib/postgresql/15/bin supabase/tests/elemental/consent-recheck-migration.sh
#   ELEMENTAL_TEST_PORT=55485 ...          # another port (default 55442)
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
# shellcheck source=../shift_quests/pg-preflight.sh
. "$ROOT/supabase/tests/shift_quests/pg-preflight.sh"

CONSENT="$ROOT/supabase/migrations/20261201205000_elemental_research_consent.sql"
TARGET="$ROOT/supabase/migrations/20261201230500_elemental_consent_recheck.sql"
BASE=()
for f in "$ROOT"/supabase/migrations/2026*.sql; do
  [ "$f" = "$CONSENT" ] || [ "$f" = "$TARGET" ] && continue
  # Only the files that shape the tables (the standup report function reads others).
  if grep -qiE "(create|alter) table( if not exists)? public\.hackathon_event_" "$f" && [ "$(basename "$f")" \< "$(basename "$CONSENT")" ]; then
    BASE+=("$f")
  fi
done

DATA="$(mktemp -d)"
PORT="${ELEMENTAL_TEST_PORT:-55442}"
LOG="$DATA/postgres.log"
cleanup() {
  pg_ctl -D "$DATA/db" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$DATA"
}
trap cleanup EXIT

initdb -D "$DATA/db" -U postgres --auth=trust >/dev/null
if ! pg_ctl -D "$DATA/db" -o "-p $PORT -k $DATA -c listen_addresses=127.0.0.1 -c fsync=off" -l "$LOG" -w start >/dev/null; then
  echo "Postgres did not start on port $PORT (in use? set ELEMENTAL_TEST_PORT). Its log:" >&2
  tail -n 20 "$LOG" >&2
  exit 1
fi

export PGOPTIONS="-c client_min_messages=warning"
PSQL=(psql -h 127.0.0.1 -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q)
echo "postgres $("${PSQL[@]}" -d postgres -Atc 'SHOW server_version') from $PG_BIN"

"${PSQL[@]}" -d postgres <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE shift_standup_bot NOLOGIN;
SQL

DB=""
MEMBERS=public.hackathon_event_registration_members
ADMIN=00000000-0000-4000-8000-000000000002

new_db() {
  DB="$1"
  "${PSQL[@]}" -d postgres -c "CREATE DATABASE $DB" >/dev/null
  "${PSQL[@]}" -d "$DB" <<'SQL'
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;

CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;

CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text NOT NULL, public boolean DEFAULT false);

CREATE TABLE public.user_roles (user_id uuid NOT NULL, role text NOT NULL);
INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-4000-8000-000000000002', 'admin');
SQL
  for f in "${BASE[@]}"; do apply "$f" "earlier hackathon migration"; done
}

apply() {
  local f="$1" label="$2"
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null || {
    echo "FAIL: $(basename "$f") did not apply on $DB ($label)" >&2
    exit 1
  }
}

q() { "${PSQL[@]}" -d "$DB" -Atc "$1"; }

# Runs statements as a role; exit status says whether they went through.
run_as() {
  local role="$1" sub="$2" sql="$3"
  "${PSQL[@]}" -d "$DB" >/dev/null 2>&1 <<SQL
BEGIN;
SET LOCAL ROLE $role;
SELECT set_config('request.jwt.claim.sub', '$sub', true);
$sql;
COMMIT;
SQL
}

fail() {
  echo "FAIL ($DB): $*" >&2
  exit 1
}

# What a re-run could change: the tables' grants and RLS, the triggers, and the functions.
catalog() {
  q "SELECT k || ' | ' || v FROM (
       SELECT 'relation ' || c.relname AS k,
         'rls=' || c.relrowsecurity || ' acl=' || coalesce((SELECT string_agg(a::text, ',' ORDER BY a::text) FROM unnest(c.relacl) a), 'default') AS v
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname LIKE 'hackathon\_%' AND c.relkind = 'r'
       UNION ALL
       SELECT 'trigger ' || c.relname || '.' || t.tgname, pg_get_triggerdef(t.oid)
       FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
       WHERE NOT t.tgisinternal AND c.relname LIKE 'hackathon\_%'
       UNION ALL
       SELECT 'function ' || p.proname, md5(pg_get_functiondef(p.oid)) || ' acl=' || coalesce(p.proacl::text, 'default')
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public' AND p.proname LIKE 'hackathon\_%'
     ) t ORDER BY 1"
}

# A paid one-person sign-up with one member; prints the sign-up's id.
solo() {
  q "WITH r AS (
       INSERT INTO public.hackathon_event_registrations (event_slug, status, member_count, amount_baht, contact_email, contact_phone)
       VALUES ('$1', 'paid', 1, 0, '$1@example.invalid', '000') RETURNING id
     ), m AS (
       INSERT INTO $MEMBERS (registration_id, position, full_name, age, school, parent_consent, parent_name, parent_phone)
       SELECT id, 1, 'Solo Member', 16, 'Test School', true, 'Test Parent', '000' FROM r RETURNING registration_id
     ) SELECT registration_id FROM m" | head -n 1
}

solo_with_yes() {
  local reg
  reg="$(solo "$1")"
  run_as service_role "" "UPDATE $MEMBERS SET student_research_opt_in = true WHERE registration_id = '$reg'" \
    || fail "a one-person sign-up couldn't take a research yes"
  echo "$reg"
}

yes_count() {
  q "SELECT count(*) FROM $MEMBERS WHERE registration_id = '$1' AND student_research_opt_in IS TRUE"
}

add_member_sql() {
  echo "INSERT INTO $MEMBERS (registration_id, position, full_name, age, school, parent_consent, parent_name, parent_phone) VALUES ('$1', 2, 'Added Member', 16, 'Test School', true, 'Test Parent', '000')"
}

# A yes on a group row, as if no guard had ever been there.
stale_group_yes() {
  local reg
  reg="$(solo "$1")"
  q "ALTER TABLE $MEMBERS DISABLE TRIGGER USER;
     ALTER TABLE public.hackathon_event_registrations DISABLE TRIGGER USER;
     UPDATE public.hackathon_event_registrations SET member_count = 2 WHERE id = '$reg';
     UPDATE $MEMBERS SET student_research_opt_in = true, parent_consented_at = now(), parent_research_opt_in = true
       WHERE registration_id = '$reg';
     ALTER TABLE $MEMBERS ENABLE TRIGGER USER;
     ALTER TABLE public.hackathon_event_registrations ENABLE TRIGGER USER;" >/dev/null
  [ "$(yes_count "$reg")" = 1 ] || fail "couldn't set up a yes on a group row"
  echo "$reg"
}

checks() {
  local who role sub reg other held

  for who in service_role admin; do
    if [ "$who" = admin ]; then role=authenticated; sub="$ADMIN"; else role=service_role; sub=""; fi

    reg="$(solo_with_yes "count-$who-$DB")"
    run_as "$role" "$sub" "UPDATE public.hackathon_event_registrations SET member_count = 2 WHERE id = '$reg'" \
      || fail "$who couldn't make a one-person sign-up a group"
    [ "$(yes_count "$reg")" = 0 ] || fail "member_count 1 -> 2 ($who) left a research yes"

    reg="$(solo_with_yes "rows-$who-$DB")"
    run_as "$role" "$sub" "$(add_member_sql "$reg")" || fail "$who couldn't add a member to a sign-up"
    [ "$(yes_count "$reg")" = 0 ] || fail "adding a member ($who) left a research yes"
    [ "$(q "SELECT count(*) FROM $MEMBERS WHERE registration_id = '$reg'")" = 2 ] || fail "the member wasn't added"
  done

  reg="$(solo_with_yes "moved-onto-$DB")"
  other="$(solo "moved-from-$DB")"
  run_as service_role "" "UPDATE $MEMBERS SET registration_id = '$reg', position = 2 WHERE registration_id = '$other'" \
    || fail "couldn't move a member between sign-ups"
  [ "$(yes_count "$reg")" = 0 ] || fail "a member moved onto a sign-up left its research yes"

  reg="$(solo_with_yes "stays-solo-$DB")"
  run_as service_role "" "UPDATE public.hackathon_event_registrations SET member_count = 1, amount_baht = 1 WHERE id = '$reg'"
  run_as service_role "" "UPDATE $MEMBERS SET start_answered_at = now() WHERE registration_id = '$reg'"
  [ "$(yes_count "$reg")" = 1 ] || fail "an unrelated change to a one-person sign-up cleared its research yes"
  echo "  ok: a sign-up that becomes a group (member_count, a member added or moved onto it) loses every research yes"

  # member_count still 1, but two member rows: 205000's guard alone would let this through.
  reg="$(solo "rows-not-count-$DB")"
  run_as service_role "" "$(add_member_sql "$reg")"
  if run_as service_role "" "UPDATE $MEMBERS SET student_research_opt_in = true WHERE registration_id = '$reg'"; then
    fail "a sign-up with two member rows took a research yes"
  fi
  if run_as service_role "" "UPDATE $MEMBERS m SET student_research_opt_in = true FROM public.hackathon_event_registrations r WHERE r.id = m.registration_id AND r.member_count <> 1"; then
    fail "a group sign-up took a research yes"
  fi
  run_as service_role "" "UPDATE $MEMBERS SET student_research_opt_in = false WHERE registration_id = '$reg'" \
    || fail "a group sign-up couldn't record a research no"
  echo "  ok: a group can't take a research yes, by member_count or by member rows"

  reg="$(stale_group_yes "stale-$DB")"
  run_as service_role "" "UPDATE $MEMBERS SET parent_withdrawn_at = now(), parent_research_opt_in = false WHERE registration_id = '$reg'" \
    || fail "a research yes on a group row blocked the parent's withdrawal"
  [ "$(q "SELECT count(*) FROM $MEMBERS WHERE registration_id = '$reg' AND parent_withdrawn_at IS NOT NULL")" = 1 ] \
    || fail "the withdrawal wasn't recorded"
  [ "$(yes_count "$reg")" = 0 ] || fail "the withdrawal left the research yes on a group row"
  reg="$(stale_group_yes "stale-student-$DB")"
  for withdrawal in "student_research_opt_in = false" "parent_research_opt_in = false" "parent_withdrawn_at = now()" "start_answered_at = now()"; do
    run_as service_role "" "UPDATE $MEMBERS SET $withdrawal WHERE registration_id = '$reg'" \
      || fail "the guard blocked an update ($withdrawal) of a row holding a stale yes"
  done
  echo "  ok: a yes left on a group row never blocks a withdrawal; it is cleared"

  for t in hackathon_discord_link_states hackathon_account_code_challenges; do
    for role in anon authenticated; do
      held="$(q "SELECT coalesce(string_agg(p, ','), '') FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p WHERE has_table_privilege('$role', 'public.$t', p)")"
      [ -z "$held" ] || fail "$role holds $held on $t"
    done
    held="$(q "SELECT string_agg(p, ',' ORDER BY p) FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) p WHERE has_table_privilege('service_role', 'public.$t', p)")"
    [ "$held" = "DELETE,INSERT,SELECT,UPDATE" ] || fail "service_role holds only '$held' on $t"
    [ "$(q "SELECT relrowsecurity FROM pg_class WHERE oid = 'public.$t'::regclass")" = t ] || fail "$t has RLS off"
    run_as anon "" "SELECT count(*) FROM public.$t" && fail "anon read $t"
    run_as authenticated "$ADMIN" "SELECT count(*) FROM public.$t" && fail "an admin's own session read $t"
    run_as service_role "" "SELECT count(*) FROM public.$t" || fail "the service role couldn't read $t"
  done
  echo "  ok: the Discord link states and email code challenges grant the browser roles nothing"

  [ "$(q "SELECT has_function_privilege('authenticated', 'public.hackathon_group_research_reset()', 'EXECUTE')")" = f ] \
    || fail "the browser roles may execute the security definer reset"
}

echo "applying ${#BASE[@]} earlier hackathon migrations to each database"

# In order: 205000 (already holding a yes on a group row), then 230500 twice.
new_db elemental_in_order
apply "$CONSENT" "205000"
stale="$(stale_group_yes "before-recheck")"
apply "$TARGET" "first run"
[ "$(yes_count "$stale")" = 0 ] || fail "230500 left a research yes on a group row it found"
first="$(catalog)"
apply "$TARGET" "second run"
[ "$(catalog)" = "$first" ] || { diff <(echo "$first") <(catalog) >&2 || true; fail "a second run changed the catalog"; }
echo "ok: 205000 then 230500 applies, clears a yes it finds on a group, and a second run changes nothing"
checks
echo "ok: in order"

# 230500 first, then 205000.
new_db elemental_reversed
apply "$TARGET" "before 205000"
apply "$CONSENT" "205000 after 230500"
checks
reversed="$(catalog)"
[ "$(DB=elemental_in_order catalog)" = "$reversed" ] \
  || { diff <(DB=elemental_in_order catalog) <(echo "$reversed") >&2 || true; fail "the two orders end in different catalogs"; }
echo "ok: 230500 before 205000 ends in the same state"
