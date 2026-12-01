#!/usr/bin/env bash
# Applies the Elemental research and consent migration (20261201205000) to a
# throwaway Postgres cluster, once and then again, as `supabase db push` would
# in production, and checks that:
#   - it applies on top of every earlier hackathon_event migration,
#   - a second run changes nothing (same catalog, same rows),
#   - every new table has row level security, and the browser roles (anon,
#     authenticated without the admin role) read no rows,
#   - an admin's own session can't write the consent columns or the answers,
#     while the service role can (security review of #451),
#   - a group sign-up can't hold a student's research yes.
#
# Supabase's pieces the migrations lean on (the three API roles, auth.users,
# auth.uid(), storage.buckets, user_roles) are stubbed. Never touches the
# linked Supabase project or any existing database.
#
#   supabase/tests/elemental/research-migration.sh
#   PG_BIN=/usr/lib/postgresql/15/bin supabase/tests/elemental/research-migration.sh
#   ELEMENTAL_TEST_PORT=55484 ...          # another port (default 55441)
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
# shellcheck source=../shift_quests/pg-preflight.sh
. "$ROOT/supabase/tests/shift_quests/pg-preflight.sh"

TARGET="$ROOT/supabase/migrations/20261201205000_elemental_research_consent.sql"
BASE=()
for f in "$ROOT"/supabase/migrations/2026*.sql; do
  [ "$f" = "$TARGET" ] && continue
  # Only the files that shape the tables (the standup report function reads others).
  if grep -qiE "(create|alter) table( if not exists)? public\.hackathon_event_" "$f" && [ "$(basename "$f")" \< "$(basename "$TARGET")" ]; then
    BASE+=("$f")
  fi
done

DATA="$(mktemp -d)"
PORT="${ELEMENTAL_TEST_PORT:-55441}"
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
CREATE DATABASE elemental;
SQL

"${PSQL[@]}" -d elemental <<'SQL'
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
SQL

apply() {
  local f="$1" label="$2"
  "${PSQL[@]}" -d elemental -f "$f" >/dev/null || {
    echo "FAIL: $(basename "$f") did not apply ($label)" >&2
    exit 1
  }
}

for f in "${BASE[@]}"; do apply "$f" "earlier hackathon migration"; done
echo "applied ${#BASE[@]} earlier hackathon migrations"

# What a re-run could change on the tables this migration touches.
catalog() {
  "${PSQL[@]}" -d elemental -At <<'SQL'
SELECT k || ' | ' || v FROM (
  SELECT 'relation ' || c.relname AS k,
    c.relkind::text || ' rls=' || c.relrowsecurity
      || ' acl=' || coalesce((SELECT string_agg(a::text, ',' ORDER BY a::text) FROM unnest(c.relacl) a), 'default') AS v
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname LIKE 'hackathon\_%'
  UNION ALL
  SELECT 'column ' || c.relname || '.' || a.attname,
    a.attnum || ' ' || format_type(a.atttypid, a.atttypmod) || ' notnull=' || a.attnotnull
      || ' default=' || coalesce(pg_get_expr(d.adbin, d.adrelid), '-')
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
  WHERE n.nspname = 'public' AND c.relname LIKE 'hackathon\_%' AND c.relkind IN ('r', 'p')
    AND a.attnum > 0 AND NOT a.attisdropped
  UNION ALL
  SELECT 'constraint ' || c.relname || '.' || co.conname, pg_get_constraintdef(co.oid)
  FROM pg_constraint co JOIN pg_class c ON c.oid = co.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname LIKE 'hackathon\_%'
  UNION ALL
  SELECT 'index ' || i.relname, pg_get_indexdef(i.oid)
  FROM pg_index x
  JOIN pg_class i ON i.oid = x.indexrelid
  JOIN pg_class c ON c.oid = x.indrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname LIKE 'hackathon\_%'
  UNION ALL
  SELECT 'policy ' || c.relname || '.' || pol.polname,
    pol.polcmd::text || ' roles=' || pol.polroles::regrole[]::text
      || ' using=' || coalesce(pg_get_expr(pol.polqual, pol.polrelid), '-')
      || ' check=' || coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '-')
  FROM pg_policy pol JOIN pg_class c ON c.oid = pol.polrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname LIKE 'hackathon\_%'
) t ORDER BY 1;
SQL
}

apply "$TARGET" "first run"
"${PSQL[@]}" -d elemental <<'SQL'
-- One paid sign-up, one member, one answer and one hand-in, so the re-run
-- and the role checks see real rows.
INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-4000-8000-000000000002', 'admin');
WITH r AS (
  INSERT INTO public.hackathon_event_registrations (event_slug, status, member_count, amount_baht, contact_email, contact_phone)
  VALUES ('elemental-test', 'paid', 1, 0, 'test@example.invalid', '000') RETURNING id
), m AS (
  INSERT INTO public.hackathon_event_registration_members
    (registration_id, position, full_name, age, school, parent_consent, parent_name, parent_phone)
  SELECT id, 1, 'Test Member', 16, 'Test School', true, 'Test Parent', '000' FROM r RETURNING id, registration_id
), a AS (
  INSERT INTO public.hackathon_research_responses (event_slug, registration_id, member_id, phase, questionnaire_version, answers)
  SELECT 'elemental-test', registration_id, id, 'start', 'test', '{}'::jsonb FROM m RETURNING 1
)
INSERT INTO public.hackathon_event_handins (event_slug, team_key, registration_id, project_name, video_url, description)
SELECT 'elemental-test', 'reg:' || id, id, 'Test', 'https://example.invalid', 'Test hand-in' FROM r;
INSERT INTO public.hackathon_discord_link_states (state_hash, registration_id, owner_user_id, expires_at)
SELECT 'test-state-hash', id, '00000000-0000-4000-8000-000000000001', now() + interval '10 minutes'
FROM public.hackathon_event_registrations LIMIT 1;
INSERT INTO public.hackathon_account_code_challenges (subject_hash, code_hash, expires_at)
VALUES ('test-subject', 'test-code', now() + interval '10 minutes');
SQL
first="$(catalog)"
apply "$TARGET" "second run"
second="$(catalog)"
if [ "$first" != "$second" ]; then
  echo "FAIL: a second run changed the catalog:" >&2
  diff <(echo "$first") <(echo "$second") >&2 || true
  exit 1
fi
echo "ok: applies twice, second run changes nothing ($(echo "$first" | wc -l | tr -d ' ') catalog lines)"

"${PSQL[@]}" -d elemental -At <<'SQL' | sed 's/^/  /'
SELECT 'rls on ' || relname || ': ' || relrowsecurity FROM pg_class
WHERE relname IN ('hackathon_research_responses', 'hackathon_event_handins', 'hackathon_discord_link_states', 'hackathon_account_code_challenges') ORDER BY 1;
SQL
rls_off="$("${PSQL[@]}" -d elemental -Atc "SELECT count(*) FROM pg_class WHERE relname IN ('hackathon_research_responses', 'hackathon_event_handins', 'hackathon_discord_link_states', 'hackathon_account_code_challenges') AND NOT relrowsecurity")"
[ "$rls_off" = 0 ] || { echo "FAIL: a new table has RLS off" >&2; exit 1; }

# The browser roles: anon, a signed-in student, then an admin.
count_as() {
  local role="$1" sub="$2" table="$3"
  "${PSQL[@]}" -d elemental -At <<SQL
BEGIN;
SET LOCAL ROLE $role;
SELECT set_config('request.jwt.claim.sub', '$sub', true);
SELECT count(*) FROM public.$table;
COMMIT;
SQL
}
for t in hackathon_research_responses hackathon_event_handins; do
  anon="$(count_as anon '' "$t" | tail -n 1)"
  student="$(count_as authenticated 00000000-0000-4000-8000-000000000001 "$t" | tail -n 1)"
  admin="$(count_as authenticated 00000000-0000-4000-8000-000000000002 "$t" | tail -n 1)"
  echo "  $t: anon reads $anon, a student reads $student, an admin reads $admin"
  if [ "$anon" != 0 ] || [ "$student" != 0 ] || [ "$admin" != 1 ]; then
    echo "FAIL: $t is readable by the wrong role" >&2
    exit 1
  fi
done
echo "ok: RLS on both new tables; only admins (and the service role) read them"

for t in hackathon_discord_link_states hackathon_account_code_challenges; do
  anon="$(count_as anon '' "$t" | tail -n 1)"
  student="$(count_as authenticated 00000000-0000-4000-8000-000000000001 "$t" | tail -n 1)"
  admin="$(count_as authenticated 00000000-0000-4000-8000-000000000002 "$t" | tail -n 1)"
  echo "  $t: anon reads $anon, a student reads $student, an admin reads $admin"
  if [ "$anon" != 0 ] || [ "$student" != 0 ] || [ "$admin" != 0 ]; then
    echo "FAIL: $t is readable from the browser" >&2
    exit 1
  fi
done
echo "ok: the Discord link states and email code challenges are server-only"

# Runs one statement as a role; exit status says whether it went through.
run_as() {
  local role="$1" sub="$2" sql="$3"
  "${PSQL[@]}" -d elemental >/dev/null 2>&1 <<SQL
BEGIN;
SET LOCAL ROLE $role;
SELECT set_config('request.jwt.claim.sub', '$sub', true);
$sql;
COMMIT;
SQL
}
ADMIN=00000000-0000-4000-8000-000000000002
MEMBERS=public.hackathon_event_registration_members
for col in "parent_consented_at = now()" "parent_research_opt_in = true" "student_research_opt_in = true" \
  "start_answered_at = now()" "parent_offline_consent_at = now()" "parent_email = 'x@example.invalid'"; do
  if run_as authenticated "$ADMIN" "UPDATE $MEMBERS SET $col"; then
    echo "FAIL: an admin's own session changed a consent column ($col)" >&2
    exit 1
  fi
done
if ! run_as authenticated "$ADMIN" "UPDATE $MEMBERS SET school = 'Renamed School'"; then
  echo "FAIL: the guard blocked an admin editing a column that isn't consent evidence" >&2
  exit 1
fi
if run_as authenticated "$ADMIN" "INSERT INTO $MEMBERS (registration_id, position, full_name, age, school, parent_consent, parent_name, parent_phone, parent_consented_at) SELECT registration_id, 9, 'Forged', 16, 'School', true, 'P', '0', now() FROM $MEMBERS LIMIT 1"; then
  echo "FAIL: an admin's own session inserted a member with consent set" >&2
  exit 1
fi
if run_as authenticated "$ADMIN" "UPDATE public.hackathon_research_responses SET answers = '{\"forged\": true}'::jsonb"; then
  updated="$("${PSQL[@]}" -d elemental -Atc "SELECT count(*) FROM public.hackathon_research_responses WHERE answers ? 'forged'")"
  [ "$updated" = 0 ] || { echo "FAIL: an admin's own session rewrote an answer" >&2; exit 1; }
fi
if ! run_as service_role "" "UPDATE $MEMBERS SET parent_consented_at = now(), student_research_opt_in = true"; then
  echo "FAIL: the service role couldn't write the consent columns" >&2
  exit 1
fi
echo "ok: only the server writes consent evidence; admins edit the rest and read answers only"

"${PSQL[@]}" -d elemental >/dev/null <<'SQL'
WITH r AS (
  INSERT INTO public.hackathon_event_registrations (event_slug, status, member_count, amount_baht, contact_email, contact_phone)
  VALUES ('elemental-test-group', 'paid', 2, 0, 'group@example.invalid', '000') RETURNING id
)
INSERT INTO public.hackathon_event_registration_members
  (registration_id, position, full_name, age, school, parent_consent, parent_name, parent_phone)
SELECT id, p, 'Group Member ' || p, 16, 'Test School', true, 'Test Parent', '000' FROM r, generate_series(1, 2) p;
SQL
if run_as service_role "" "UPDATE $MEMBERS m SET student_research_opt_in = true FROM public.hackathon_event_registrations r WHERE r.id = m.registration_id AND r.member_count = 2"; then
  echo "FAIL: a group sign-up took a research yes" >&2
  exit 1
fi
if ! run_as service_role "" "UPDATE $MEMBERS m SET student_research_opt_in = false, start_answered_at = now() FROM public.hackathon_event_registrations r WHERE r.id = m.registration_id AND r.member_count = 2"; then
  echo "FAIL: a group sign-up couldn't record a research no" >&2
  exit 1
fi
echo "ok: a group sign-up holds no research yes"

# Staff-recorded parent sign-off (LINE or paper): nullable columns, only the
# two known ways, a note of 3 to 300 characters.
offline_cols="$("${PSQL[@]}" -d elemental -Atc "SELECT count(*) FROM information_schema.columns WHERE table_name = 'hackathon_event_registration_members' AND column_name LIKE 'parent\_offline\_consent\_%' AND is_nullable = 'YES'")"
[ "$offline_cols" = 4 ] || { echo "FAIL: expected 4 nullable parent_offline_consent_* columns, found $offline_cols" >&2; exit 1; }
"${PSQL[@]}" -d elemental -c "UPDATE public.hackathon_event_registration_members SET parent_offline_consent_at = now(), parent_offline_consent_via = 'line', parent_offline_consent_note = 'test note', parent_offline_consent_by = '00000000-0000-4000-8000-000000000002'" >/dev/null
for bad in "parent_offline_consent_via = 'email'" "parent_offline_consent_note = 'x'"; do
  if "${PSQL[@]}" -d elemental -c "UPDATE public.hackathon_event_registration_members SET $bad" >/dev/null 2>&1; then
    echo "FAIL: the offline sign-off columns accepted $bad" >&2
    exit 1
  fi
done
echo "ok: staff-recorded parent sign-off columns are nullable and checked"
