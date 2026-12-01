/**
 * SHIFT High Island: people come back to people (20261130120000_shift_quest_social).
 *   * the daily fact DM: on by default (daily_dm null), an explicit off kept;
 *     queued only at daily_hour Bangkok, while reminders_enabled, inside an
 *     active season that covers today; never to staff, unstarted, erased or
 *     unconsented members, nor to anyone active today (a write or a visit) or
 *     sent a come-back DM today; one a day (dedupe per member per day);
 *     params are island numbers and two own facts, never a name; the claim's
 *     re-check; turning it off drops what is queued;
 *   * the state and the choice: {enabled, dm, hour}, staff not_allowed;
 *   * reviewer alerts: the pings (the role, the reviewers, else the admins),
 *     the reviewer_role setting, the 09:00 overdue post (24 hours, one a day,
 *     no student name or id);
 *   * the mentor-seen mark: first open by staff only, a notice and the update
 *     DM, never twice, never on decided work;
 *   * the peer check: a notice to the submitter when a check lands, one per
 *     submission a day;
 *   * the social read: seen, checks, checked_today, peer_waiting, daily;
 *   * the grants: the queues and pings the bot's, the state and choice both's,
 *     the seen mark and the social read the website's, the helpers nobody's.
 *
 *   supabase/tests/shift_quests/run-local.sh
 *
 * Needs a disposable database with the shift_quest migrations applied (the
 * runner makes one). Refuses anything else: it writes committed rows.
 * All identities are synthetic.
 */
import { Client } from "pg";

const adminUrl = process.env.SHIFT_QUESTS_TEST_DATABASE_URL;
const botUrl = process.env.SHIFT_QUESTS_BOT_DATABASE_URL;
const webUrl = process.env.SHIFT_QUESTS_WEB_DATABASE_URL;
if (!adminUrl || !botUrl || !webUrl || process.env.SHIFT_QUESTS_TEST_DISPOSABLE !== "1") {
  console.error("Run through supabase/tests/shift_quests/run-local.sh (needs a disposable database).");
  process.exit(2);
}
for (const url of [adminUrl, botUrl, webUrl]) {
  if (!["127.0.0.1", "localhost", "::1"].includes(new URL(url).hostname)) {
    console.error("Refusing a non-local database");
    process.exit(2);
  }
}

// Synthetic Discord ids.
const ADMIN = "993000000000000001";
const R1 = "993000000000000002"; // a reviewer
const S1 = "993000000000000011"; // default on, has a team and a gift
const S2 = "993000000000000012"; // turns the daily DM off
const S3 = "993000000000000013"; // active today
const S4 = "993000000000000014"; // got a come-back DM today
const S5 = "993000000000000015"; // erased
const S6 = "993000000000000016"; // S1's teammate, wrote a note today
const S7 = "993000000000000017"; // a peer on another team
const S8 = "993000000000000018"; // visited the island today (the hook)
const PENDING = "993000000000000090"; // known, has not finished /start
const NOBODY = "993099999999999999";
const STUDENTS = [S1, S2, S3, S4, S5, S6, S7, S8];
const ROLE = "993000000000000777";

let failures = 0;
let passes = 0;
function check(ok: boolean, name: string, detail?: unknown): void {
  if (ok) {
    passes += 1;
    console.log(`ok - ${name}`);
  } else {
    failures += 1;
    console.log(`not ok - ${name}${detail === undefined ? "" : ` :: ${JSON.stringify(detail)}`}`);
  }
}

type Json = Record<string, any>;

async function connect(url: string): Promise<Client> {
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

async function call<T = any>(c: Client, fn: string, ...args: unknown[]): Promise<T> {
  const params = args.map((_, i) => `$${i + 1}`).join(", ");
  const { rows } = await c.query(`select public.${fn}(${params}) as r`, args);
  return rows[0].r as T;
}

/** 'ok', the sq code of a refusal, or the error message. */
async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "ok";
  } catch (error) {
    const message = (error as Error).message;
    return message.startsWith("sq:") ? message.slice(3) : message;
  }
}

async function scalar<T = any>(c: Client, sql: string, args: unknown[] = []): Promise<T> {
  const { rows } = await c.query(sql, args);
  return rows[0] ? (Object.values(rows[0])[0] as T) : (undefined as T);
}

const keys = (o: Json | null | undefined) => (o ? Object.keys(o).sort().join(",") : String(o));

async function main(): Promise<void> {
  const db = await connect(adminUrl!);
  const bot = await connect(botUrl!);
  const web = await connect(webUrl!);

  const count = async (sql: string, args: unknown[] = []) => Number(await scalar(db, sql, args));
  const T = await scalar<string>(db, "select public.shift_quest__bkk_today()::text");
  const shift = (n: number, date = T) => {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const at = (hhmm: string, date = T) => `${date}T${hhmm}:00+07:00`;
  const ids: Record<string, string> = {};
  const mid = async (discord: string) => {
    if (!ids[discord]) ids[discord] = await scalar<string>(db, "select id::text from public.shift_quest_members where discord_user_id = $1", [discord]);
    return ids[discord];
  };
  const enqueue = (when: string) => call<number>(bot, "shift_quest_enqueue_daily", when);
  const dailyRows = async (who: string): Promise<Json[]> => (await db.query(
    "select dedupe_key, target_kind, kind, params, status, last_error from public.shift_quest_outbox where kind = 'daily' and member_id = $1 order by created_at",
    [await mid(who)],
  )).rows;
  const due = async (who: string, key: string | null, when: string) =>
    scalar<boolean>(db, "select public.shift_quest__daily_due($1::uuid, $2, $3::timestamptz)", [await mid(who), key, when]);
  const keyOf = async (who: string, date = T) => `daily:${await mid(who)}:${date}`;
  const audits = (action: string) => count("select count(*) from public.shift_quest_audit where action = $1", [action]);

  // --- Grants -------------------------------------------------------------------------------------------
  const FNS: [string, "bot" | "web" | "both"][] = [
    ["shift_quest_enqueue_daily(timestamp with time zone)", "bot"],
    ["shift_quest_enqueue_review_overdue(timestamp with time zone)", "bot"],
    ["shift_quest_reviewer_pings()", "bot"],
    ["shift_quest_daily_state(text)", "both"],
    ["shift_quest_daily_set(text,boolean)", "both"],
    ["shift_quest_review_seen(text,uuid)", "web"],
    ["shift_quest_social(text)", "web"],
  ];
  const HELPERS = [
    "shift_quest__visited_on(uuid,date)", "shift_quest__lanterns(date)", "shift_quest__daily_active(uuid,date)",
    "shift_quest__daily_live(date)", "shift_quest__daily_member(uuid)", "shift_quest__daily_key(uuid,date)",
    "shift_quest__daily_comeback_today(uuid,date)", "shift_quest__daily_active_count(date)", "shift_quest__daily_island(date)",
    "shift_quest__daily_mine(uuid,date)", "shift_quest__daily_due(uuid,text,timestamp with time zone)",
    "shift_quest__daily_json(uuid)", "shift_quest__peer_landed()",
  ];
  const grants = async (sig: string): Promise<Json> => (await db.query(
    `select has_function_privilege('shift_quest_bot', p.oid, 'EXECUTE') as bot,
            has_function_privilege('shift_quest_web', p.oid, 'EXECUTE') as web,
            has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
            has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated,
            has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role,
            p.prosecdef as definer,
            coalesce(p.proconfig, '{}') @> array['search_path=public'] as pinned
     from pg_proc p where p.oid = $1::regprocedure`,
    [`public.${sig}`],
  )).rows[0];
  for (const [sig, who] of FNS) {
    const g = await grants(sig);
    check(g?.bot === (who !== "web") && g.web === (who !== "bot") && !g.anon && !g.authenticated && g.service_role && g.definer && g.pinned,
      `${sig}: ${who === "both" ? "the bot's and the website's" : who === "bot" ? "the bot's only" : "the website's only"}`, g);
  }
  for (const sig of HELPERS) {
    const g = await grants(sig);
    check(g && !g.bot && !g.web && !g.anon && !g.authenticated && !g.service_role && g.pinned, `${sig}: a helper no login runs`, g);
  }

  // --- Columns ------------------------------------------------------------------------------------------
  const cols = (await db.query(
    `select table_name || '.' || column_name as col, is_nullable, column_default from information_schema.columns
     where table_schema = 'public' and ((table_name = 'shift_quest_members' and column_name in ('daily_dm', 'daily_dm_at'))
       or (table_name = 'shift_quest_settings' and column_name in ('daily_hour', 'reviewer_role_id', 'review_overdue_hour'))
       or (table_name = 'shift_quest_submissions' and column_name in ('seen_at', 'seen_by')))
     order by 1`,
  )).rows;
  check(JSON.stringify(cols) === JSON.stringify([
    { col: "shift_quest_members.daily_dm", is_nullable: "YES", column_default: null },
    { col: "shift_quest_members.daily_dm_at", is_nullable: "YES", column_default: null },
    { col: "shift_quest_settings.daily_hour", is_nullable: "NO", column_default: "19" },
    { col: "shift_quest_settings.review_overdue_hour", is_nullable: "NO", column_default: "9" },
    { col: "shift_quest_settings.reviewer_role_id", is_nullable: "YES", column_default: null },
    { col: "shift_quest_submissions.seen_at", is_nullable: "YES", column_default: null },
    { col: "shift_quest_submissions.seen_by", is_nullable: "YES", column_default: null },
  ]), "the columns: daily_dm null by default (on), daily_hour 19, review_overdue_hour 9, the reviewer role, seen_at and seen_by", cols);

  // --- Fixtures -----------------------------------------------------------------------------------------
  await db.query("update public.shift_quest_settings set consent_required = false, reminders_enabled = false where id");
  // The update round's fact in the DM (20261130140000) follows the real clock: update_round.ts tests it, so it is off here.
  await db.query("update public.shift_quest_settings set update_round_enabled = false where id");
  await call(db, "shift_quest_bootstrap_admin", ADMIN, "Social Admin");
  await call(bot, "shift_quest_admin_role", ADMIN, R1, "Social Reviewer", "reviewer", true);
  for (const id of STUDENTS) await call(web, "shift_quest_start", id, `Social ${id.slice(-2)}`, null);
  await db.query("insert into public.shift_quest_members (discord_user_id, display_name) values ($1, 'Social Pending')", [PENDING]);
  await db.query("update public.shift_quest_members set onboarded_at = now() - interval '30 days' where discord_user_id = any($1)",
    [[...STUDENTS, ADMIN, R1]]);
  await db.query("delete from public.shift_quest_seasons");
  await db.query(
    "insert into public.shift_quest_seasons (name, starts_on, ends_on, demo_day, status) values ('Social Season', $1::date - 10, $1::date + 7, $1::date + 7, 'active')",
    [T],
  );
  for (const id of [...STUDENTS, ADMIN, R1, PENDING]) await mid(id);
  // Nobody wrote anything today: clear any journal rows from /start.
  await db.query("delete from public.shift_quest_progress");

  // S1 and S6 share a project; S1's tree has an unpicked gift.
  const project = await scalar<string>(db,
    "insert into public.shift_quest_projects (name, route, created_by) values ('Social Team', 'software', $1) returning id::text", [ids[S1]]);
  await db.query("insert into public.shift_quest_project_members (project_id, member_id, status) values ($1, $2, 'active'), ($1, $3, 'active')",
    [project, ids[S1], ids[S6]]);
  await db.query("update public.shift_quest_members set current_project_id = $1 where id = any($2::uuid[])", [project, [ids[S1], ids[S6]]]);
  await db.query("insert into public.shift_quest_tree_gifts (project_id, member_id, source, options) values ($1, $2, 'social-test', '{shape:round}')",
    [project, ids[S1]]);
  // S6 wrote a note today; S3 checked in today.
  await db.query("insert into public.shift_quest_progress (member_id, kind, changed) values ($1, 'note', 'บันทึก')", [ids[S6]]);
  await db.query("insert into public.shift_quest_progress (member_id, kind) values ($1, 'tap')", [ids[S3]]);
  // S4 got a come-back DM today.
  await db.query("insert into public.shift_quest_outbox (dedupe_key, target_kind, member_id, kind, status) values ($1, 'dm', $2, 'away', 'sent')",
    [`away:${ids[S4]}:${T}`, ids[S4]]);
  // S5 is erased.
  await db.query("update public.shift_quest_members set discord_user_id = null, display_name = null, erased_at = now() where id = $1", [ids[S5]]);
  // S8 visited today (the data lane's hook).
  await db.query(`create or replace function public.shift_quest__visited_on(p_member uuid, p_day date) returns boolean
    language sql stable security definer set search_path = public as $$ select p_member = '${ids[S8]}'::uuid $$`);
  // The lanterns' real body (20261130130000_shift_quest_island_glue) is island_daily.ts's to test; here the
  // DM's fallback, the students active today, is under test, so the island counts no lanterns.
  await db.query(`create or replace function public.shift_quest__lanterns(p_day date) returns jsonb
    language sql stable security definer set search_path = public as $$ select null::jsonb $$`);

  // --- The state and the choice ------------------------------------------------------------------------
  let st = await call<Json>(web, "shift_quest_daily_state", S1);
  check(keys(st) === "dm,enabled,hour" && st.dm === true && st.enabled === false && st.hour === 19,
    "a student who never chose reads dm: true (on by default); enabled follows reminders_enabled", st);
  for (const who of [NOBODY, null, PENDING]) {
    check(await code(call(web, "shift_quest_daily_state", who)) === "not_started", `state: ${String(who)} is not_started`);
    check(await code(call(web, "shift_quest_daily_set", who, false)) === "not_started", `set: ${String(who)} is not_started`);
  }
  st = await call<Json>(web, "shift_quest_daily_state", R1);
  check(st.dm === null, "staff read dm: null", st);
  check(await code(call(web, "shift_quest_daily_set", R1, false)) === "not_allowed", "staff cannot choose (not_allowed)");
  check(await code(call(web, "shift_quest_daily_set", S2, null)) === "bad_input", "a null choice is bad_input");
  st = await call<Json>(bot, "shift_quest_daily_set", S2, false);
  check(st.dm === false && await audits("daily_dm_off") === 1, "Discord /settings turns it off, audited daily_dm_off", st);

  // --- The queue: switch, hour, season ------------------------------------------------------------------
  check(await enqueue(at("19:00")) === 0, "reminders_enabled off: nothing is queued at 19:00");
  await db.query("update public.shift_quest_settings set reminders_enabled = true where id");
  check(await enqueue(at("18:59")) === 0 && await enqueue(at("20:00")) === 0, "only in the daily_hour (19): nothing at 18:59 or 20:00");
  await db.query("update public.shift_quest_seasons set ends_on = $1::date - 1, demo_day = $1::date - 1", [T]);
  check(await enqueue(at("19:00")) === 0, "a season that ended yesterday: nothing");
  await db.query("update public.shift_quest_seasons set status = 'closed', ends_on = $1::date + 7, demo_day = $1::date + 7", [T]);
  check(await enqueue(at("19:00")) === 0, "no active season: nothing");
  await db.query("update public.shift_quest_seasons set status = 'active'");

  await db.query("update public.shift_quest_settings set consent_required = true where id");
  check(await enqueue(at("19:00")) === 0, "consent required and none on file: nothing");
  await db.query("update public.shift_quest_settings set consent_required = false where id");

  const queued = await enqueue(at("19:00"));
  check(queued === 2, "19:00 in the season: two DMs (S1 on by default, S7 never active)", queued);
  const s1 = await dailyRows(S1);
  check(s1.length === 1 && s1[0].dedupe_key === await keyOf(S1) && s1[0].target_kind === "dm" && s1[0].status === "pending",
    "S1 gets one DM keyed daily:<member>:<today>", s1);
  check(keys(s1[0]?.params) === "active,gift,team" && s1[0].params.active === 3 && s1[0].params.gift === true && s1[0].params.team === 1,
    "its params: students active today (3: a note, a tap, a visit), the gift waiting, one teammate wrote today; nothing else", s1[0]?.params);
  const s7 = await dailyRows(S7);
  check(s7.length === 1 && keys(s7[0].params) === "active", "S7, no team and no gift: only the island number", s7[0]?.params);
  for (const [who, why] of [[S2, "turned it off"], [S3, "active today"], [S4, "got a come-back DM today"], [S5, "erased"],
    [S6, "wrote today"], [S8, "visited today"], [ADMIN, "an admin"], [R1, "a reviewer"], [PENDING, "not started"]] as const) {
    check((await dailyRows(who)).length === 0, `none for ${why}`);
  }
  check(await enqueue(at("19:30")) === 0 && (await dailyRows(S1)).length === 1, "a second tick in the hour adds nothing: one a day");
  const text = JSON.stringify((await db.query("select params from public.shift_quest_outbox where kind = 'daily'")).rows);
  check(!/Social|99300/.test(text), "no name and no Discord id in any daily DM's params", text);

  // Lanterns, when the island counts them.
  await db.query(`create or replace function public.shift_quest__lanterns(p_day date) returns jsonb
    language sql stable security definer set search_path = public as $$ select '{"lit": 40, "target": 32}'::jsonb $$`);
  const isl = await scalar<Json>(db, "select public.shift_quest__daily_island($1::date)", [T]);
  check(JSON.stringify(isl) === JSON.stringify({ lanterns: { lit: 32, target: 32 } }), "with lanterns: {lanterns: {lit, target}}, lit capped at target", isl);
  await db.query(`create or replace function public.shift_quest__lanterns(p_day date) returns jsonb
    language sql stable security definer set search_path = public as $$ select null::jsonb $$`);

  // --- The claim's re-check -----------------------------------------------------------------------------
  const k1 = await keyOf(S1);
  check(await due(S1, k1, at("19:01")) === true, "due at 19:01 with today's key");
  check(await due(S1, k1, at("21:59")) === true && await due(S1, k1, at("22:00")) === false, "due until 21:59, never at 22:00");
  check(await due(S1, k1, at("19:01", shift(1))) === false, "yesterday's key is not due today");
  check(await due(S1, await keyOf(S1, shift(1)), at("19:01")) === false, "a key for another day is not due");
  await db.query("update public.shift_quest_settings set reminders_enabled = false where id");
  check(await due(S1, k1, at("19:01")) === false, "reminders_enabled off stops a queued DM");
  await db.query("update public.shift_quest_settings set reminders_enabled = true where id");
  const tap = await scalar<string>(db, "insert into public.shift_quest_progress (member_id, kind, changed) values ($1, 'note', 'มาแล้ว') returning id::text", [ids[S1]]);
  check(await due(S1, k1, at("19:01")) === false, "a student who became active after the queue is not sent it");
  await db.query("delete from public.shift_quest_progress where id = $1", [tap]);
  check(await due(S1, k1, at("19:01")) === true, "(and is again once that write is gone)");
  st = await call<Json>(web, "shift_quest_daily_set", S1, false);
  const after = await dailyRows(S1);
  check(st.dm === false && after[0]?.status === "dropped" && after[0]?.last_error === "opted_out", "turning it off drops today's queued DM", after);
  check(await due(S1, k1, at("19:01")) === false, "and the claim would not send it");
  await call(web, "shift_quest_daily_set", S1, true);
  check(await audits("daily_dm_on") === 1, "turning it back on is audited daily_dm_on");
  check(await enqueue(at("19:10")) === 0, "the dropped row still holds the day's key: one a day, even after off and on");
  const tomorrow = await enqueue(at("19:00", shift(1)));
  check(tomorrow >= 1 && (await dailyRows(S1)).some((r) => r.dedupe_key === `daily:${ids[S1]}:${shift(1)}`), "the next day gets its own key", tomorrow);

  // --- Reviewer pings and the setting -------------------------------------------------------------------
  let pings = await call<Json>(bot, "shift_quest_reviewer_pings");
  check(pings.role_id === null && JSON.stringify(pings.user_ids) === JSON.stringify([R1]), "pings: no role set, the reviewer's id", pings);
  check(await code(call(bot, "shift_quest_admin_set", R1, "reviewer_role", ROLE)) === "not_authorized", "a reviewer cannot set the role");
  check(await code(call(bot, "shift_quest_admin_set", ADMIN, "reviewer_role", "not-a-role")) === "bad_input", "a bad role id is bad_input");
  const status = await call<Json>(bot, "shift_quest_admin_set", ADMIN, "reviewer_role", ROLE);
  check(status.settings.reviewer_role_set === true && await scalar(db, "select reviewer_role_id from public.shift_quest_settings") === ROLE && status.settings.daily_hour === 19 && status.settings.review_overdue_hour === 9,
    "/admin reviewer-role sets it; admin status shows it and the two hours", status.settings);
  pings = await call<Json>(bot, "shift_quest_reviewer_pings");
  check(pings.role_id === ROLE, "pings carry the role", pings);
  await db.query("update public.shift_quest_members set roles = '{}' where id = $1", [ids[R1]]);
  pings = await call<Json>(bot, "shift_quest_reviewer_pings");
  check(JSON.stringify(pings.user_ids) === JSON.stringify([ADMIN]), "no reviewer: the admins are pinged", pings);
  await db.query("update public.shift_quest_members set roles = '{reviewer}' where id = $1", [ids[R1]]);
  check((await call<Json>(bot, "shift_quest_admin_set", ADMIN, "reviewer_role", "")).settings.reviewer_role_set === false, "an empty value clears it");

  // --- Submissions for the overdue post, the seen mark and the peer check -------------------------------
  const quest = async (who: string, title: string, hoursAgo: number, status = "pending"): Promise<[string, string]> => {
    const inst = await scalar<string>(db,
      "insert into public.shift_quest_instances (member_id, title, goal, next_step, criteria, state) values ($1, $2, 'เป้า', 'ต่อไป', 'เกณฑ์', $3) returning id::text",
      [await mid(who), title, status === "pending" ? "submitted" : "approved"]);
    const sub = await scalar<string>(db,
      "insert into public.shift_quest_submissions (instance_id, revision, submitted_by, status, peer_open, created_at) values ($1, 1, $2, $3, true, now() - make_interval(hours => $4)) returning id::text",
      [inst, await mid(who), status, hoursAgo]);
    return [inst, sub];
  };
  const [oldInst, oldSub] = await quest(S1, "งานเก่า", 60);
  await quest(S2, "งานใหม่", 2);
  await quest(S7, "ผ่านแล้ว", 72, "approved");

  // --- The overdue post ---------------------------------------------------------------------------------
  const overdue = (when: string) => call<number>(bot, "shift_quest_enqueue_review_overdue", when);
  // Ages are fixed so today's 09:00 sees the 60-hour-old one as overdue and the 2-hour-old one not, at any hour the suite runs.
  check(await overdue(at("10:00")) === 0 && await overdue(at("08:59")) === 0, "only in review_overdue_hour (09)");
  const posted = await overdue(at("09:00"));
  const rows = (await db.query("select dedupe_key, channel_key, params from public.shift_quest_outbox where kind = 'review_overdue'")).rows;
  check(posted === 1 && rows.length === 1 && rows[0].dedupe_key === `review_overdue:${T}` && rows[0].channel_key === "staff",
    "09:00: one staff post keyed review_overdue:<today>", { posted, rows });
  const p = rows[0]?.params ?? {};
  check(p.total === 1 && p.items?.[0]?.submission_id === oldSub && p.items[0].title === "งานเก่า" && p.items[0].days >= 1,
    "only the work pending over 24 hours, the oldest first, with whole days waiting", p);
  check(keys(p) === "items,total" && Array.isArray(p.items) && p.items.every((i: Json) => keys(i) === "days,submission_id,title"),
    "its params: total and items {submission_id, title, days}; no member id or name", p);
  check(!JSON.stringify(p).includes(ids[S1]) && !/Social/.test(JSON.stringify(p)), "no student id or name in the post", p);
  check(await overdue(at("09:40")) === 0, "a second tick that day adds nothing");

  // --- The mentor-seen mark -----------------------------------------------------------------------------
  check(await code(call(web, "shift_quest_review_seen", S7, oldSub)) === "not_authorized", "a student cannot mark seen");
  check(await code(call(web, "shift_quest_review_seen", R1, "00000000-0000-4000-8000-000000000000")) === "not_found", "no such submission: not_found");
  check(await call<boolean>(web, "shift_quest_review_seen", R1, oldSub) === true, "a reviewer's first open marks it");
  const seen = (await db.query("select seen_at is not null as seen, seen_by::text from public.shift_quest_submissions where id = $1", [oldSub])).rows[0];
  check(seen.seen === true && seen.seen_by === ids[R1], "seen_at and seen_by recorded", seen);
  const inbox = (await db.query("select kind, params from public.shift_quest_inbox where member_id = $1 and kind = 'review_seen'", [ids[S1]])).rows;
  check(inbox.length === 1 && JSON.stringify(inbox[0].params) === JSON.stringify({ title: "งานเก่า" }), "the submitter's notice: review_seen {title}, no name", inbox);
  const nudge = (await db.query("select params from public.shift_quest_outbox where kind = 'nudge' and member_id = $1 and dedupe_key like 'nudge:review_seen:%'", [ids[S1]])).rows;
  check(nudge.length === 1 && nudge[0].params.notice === "review_seen" && nudge[0].params.title === "งานเก่า", "and the update DM (on by default)", nudge);
  check(await call<boolean>(web, "shift_quest_review_seen", ADMIN, oldSub) === false, "a second open changes nothing");
  check(await audits("review_seen") === 1, "audited review_seen once");
  const [, doneSub] = await quest(S7, "ตัดสินแล้ว", 5, "approved");
  check(await call<boolean>(web, "shift_quest_review_seen", R1, doneSub) === false, "a decided submission is never marked");

  // --- The peer check notice ----------------------------------------------------------------------------
  await db.query("insert into public.shift_quest_peer_checks (submission_id, peer_id, line) values ($1, $2, 'ดีมาก')", [oldSub, ids[S7]]);
  await db.query("insert into public.shift_quest_peer_checks (submission_id, peer_id, line) values ($1, $2, 'เยี่ยม')", [oldSub, ids[S2]]);
  const peerInbox = (await db.query("select params from public.shift_quest_inbox where member_id = $1 and kind = 'peer_checked'", [ids[S1]])).rows;
  check(peerInbox.length === 1 && JSON.stringify(peerInbox[0].params) === JSON.stringify({ title: "งานเก่า" }),
    "two checks the same day: one peer_checked notice {title}, never the peer's name or line", peerInbox);

  // --- The social read ----------------------------------------------------------------------------------
  const social = await call<Json>(web, "shift_quest_social", S1);
  check(keys(social) === "checked_today,checks,daily,peer_waiting,seen", "social: {seen, checks, checked_today, peer_waiting, daily}", social);
  check(JSON.stringify(social.seen) === JSON.stringify([oldInst]), "seen: the caller's own pending quest a mentor opened", social.seen);
  check(social.checks?.length === 1 && social.checks[0].instance_id === oldInst && social.checks[0].count === 2 && social.checked_today === 2,
    "checks and checked_today count the visible checks", social);
  await db.query("update public.shift_quest_peer_checks set hidden_at = now(), hidden_by = $2 where submission_id = $1 and peer_id = $3", [oldSub, ids[R1], ids[S2]]);
  check((await call<Json>(web, "shift_quest_social", S1)).checked_today === 1, "a hidden check is not counted");
  const s7social = await call<Json>(web, "shift_quest_social", S7);
  check(s7social.peer_waiting === 1 && JSON.stringify(s7social.seen) === "[]",
    "S7 (another team) may check S2's new work; S1's they already checked", s7social);
  const s6social = await call<Json>(web, "shift_quest_social", S6);
  check(s6social.peer_waiting === 1, "S6, S1's teammate, never counts S1's work (a teammate is conflicted), only S2's", s6social);
  const staff = await call<Json>(web, "shift_quest_social", R1);
  check(JSON.stringify(staff) === JSON.stringify({ seen: [], daily: null, checks: [], peer_waiting: 0, checked_today: 0 }), "staff read nothing", staff);
  check(await code(call(web, "shift_quest_social", NOBODY)) === "not_started", "an unknown caller is not_started");

  await db.end();
  await bot.end();
  await web.end();
  console.log(`# ${passes} passed, ${failures} failed`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
