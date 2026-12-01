/**
 * SHIFT High Island: time together in Discord voice (20261130150000_shift_quest_voice_together).
 *   * one row per student per Bangkok day, seconds and last_at only; other ids dropped;
 *   * a batch applied once; only inside an active season, today or yesterday; caps;
 *   * 15 minutes is an active day: visited_on, the lanterns, the build pieces; once a day with a round;
 *   * the team's minutes and the live cue; staff read zeros; the daily DM's minutes;
 *   * retention: flush ids 2 days, day rows 180 days;
 *   * the grants.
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
const ADMIN = "995000000000000001";
const R1 = "995000000000000002"; // a reviewer
const S1 = "995000000000000011"; // S1 and S2 are a team
const S2 = "995000000000000012";
const S3 = "995000000000000013"; // another team
const PENDING = "995000000000000090"; // known, has not finished /start
const STRANGER = "995000000000000077"; // in voice, not on the island
const NOBODY = "995099999999999999";
const STUDENTS = [S1, S2, S3];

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
  const at = (hhmm: string, date = T) => `${date}T${hhmm}+07:00`;
  const ids: Record<string, string> = {};
  const mid = async (discord: string) => {
    if (!ids[discord]) ids[discord] = await scalar<string>(db, "select id::text from public.shift_quest_members where discord_user_id = $1", [discord]);
    return ids[discord];
  };
  let n = 0;
  const batch = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  const add = (b: string, day: string, entries: unknown, when: string) =>
    scalar<number>(db, "select public.shift_quest__voice_add($1::uuid, $2::date, $3::jsonb, $4::timestamptz)", [b, day, JSON.stringify(entries), when]);
  const secs = async (who: string, day = T) =>
    Number(await scalar(db, "select coalesce((select seconds from public.shift_quest_voice_days where member_id = $1 and day = $2), 0)", [await mid(who), day]));

  // --- Grants -------------------------------------------------------------------------------------------
  const grants = async (sig: string): Promise<Json> => (await db.query(
    `select has_function_privilege('shift_quest_bot', p.oid, 'EXECUTE') as bot,
            has_function_privilege('shift_quest_web', p.oid, 'EXECUTE') as web,
            has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE') as api,
            has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role,
            coalesce(p.proconfig, '{}') @> array['search_path=public'] as pinned
     from pg_proc p where p.oid = $1::regprocedure`, [`public.${sig}`],
  )).rows[0];
  let g = await grants("shift_quest_voice_together_add(uuid,date,jsonb)");
  check(g.bot && !g.web && !g.api && g.service_role && g.pinned, "the flush is the bot's only", g);
  g = await grants("shift_quest_together(text)");
  check(!g.bot && g.web && !g.api && g.service_role && g.pinned, "the read is the website's only", g);
  for (const sig of ["shift_quest__together_min_seconds()", "shift_quest__together_day(uuid,date)", "shift_quest__active_day_list(uuid)",
    "shift_quest__together_team_minutes(uuid,date)", "shift_quest__together_team_live(uuid,timestamp with time zone)",
    "shift_quest__voice_add(uuid,date,jsonb,timestamp with time zone)", "shift_quest__build_line_days(uuid,date,date)",
    "shift_quest__daily_mine(uuid,date)"]) {
    g = await grants(sig);
    check(!g.bot && !g.web && !g.api && !g.service_role && g.pinned, `${sig}: a helper no login runs`, g);
  }
  const cols = (await db.query(
    "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'shift_quest_voice_days' order by ordinal_position",
  )).rows.map((r) => r.column_name).join(",");
  check(cols === "member_id,day,seconds,last_at", "a day row holds a member, a day, seconds and when last counted: nothing else", cols);
  for (const table of ["shift_quest_voice_days", "shift_quest_voice_flushes"]) {
    const t = (await db.query(
      `select c.relrowsecurity as rls, has_table_privilege('shift_quest_bot', c.oid, 'SELECT') or has_table_privilege('shift_quest_web', c.oid, 'SELECT')
         or has_table_privilege('anon', c.oid, 'SELECT') as open from pg_class c where c.oid = $1::regclass`, [`public.${table}`])).rows[0];
    check(t.rls && !t.open, `${table}: row level security on, no login or Data API privilege`, t);
  }

  // --- Fixtures -----------------------------------------------------------------------------------------
  await db.query("update public.shift_quest_settings set consent_required = false, reminders_enabled = false where id");
  await call(db, "shift_quest_bootstrap_admin", ADMIN, "Voice Admin");
  await call(bot, "shift_quest_admin_role", ADMIN, R1, "Voice Reviewer", "reviewer", true);
  for (const id of STUDENTS) await call(web, "shift_quest_start", id, `Voice ${id.slice(-2)}`, null);
  await db.query("insert into public.shift_quest_members (discord_user_id, display_name) values ($1, 'Voice Pending')", [PENDING]);
  await db.query("update public.shift_quest_members set onboarded_at = now() - interval '30 days' where discord_user_id = any($1)", [[...STUDENTS, ADMIN, R1]]);
  await db.query("delete from public.shift_quest_seasons");
  for (const id of [...STUDENTS, ADMIN, R1, PENDING]) await mid(id);
  await db.query("delete from public.shift_quest_progress");
  const project = await scalar<string>(db,
    "insert into public.shift_quest_projects (name, route, created_by) values ('Voice Team', 'software', $1) returning id::text", [ids[S1]]);
  await db.query("insert into public.shift_quest_project_members (project_id, member_id, status) values ($1, $2, 'active'), ($1, $3, 'active')", [project, ids[S1], ids[S2]]);
  await db.query("update public.shift_quest_members set current_project_id = $1 where id = any($2::uuid[])", [project, [ids[S1], ids[S2]]]);

  // --- The flush ----------------------------------------------------------------------------------------
  check(await add(batch(), T, [{ id: S1, seconds: 300 }], at("20:00")) === 0 && await secs(S1) === 0, "no active season: nothing is stored");
  await db.query(
    "insert into public.shift_quest_seasons (name, starts_on, ends_on, demo_day, status) values ('Voice Season', $1::date - 3, $1::date + 3, $1::date + 3, 'active')", [T]);
  const b1 = batch();
  const wrote = await add(b1, T, [{ id: S1, seconds: 300 }, { id: S2, seconds: 300 }, { id: R1, seconds: 300 }, { id: STRANGER, seconds: 300 },
    { id: PENDING, seconds: 300 }, { id: "nope", seconds: 300 }, { id: S3, seconds: "300" }], at("20:00"));
  check(wrote === 2 && await secs(S1) === 300 && await secs(S2) === 300, "students are stored: 5 minutes each", wrote);
  check(await count("select count(*) from public.shift_quest_voice_days") === 2, "staff, unknown ids, unstarted members and junk are dropped, never written");
  check(await add(b1, T, [{ id: S1, seconds: 300 }], at("20:01")) === 0 && await secs(S1) === 300, "the same batch again changes nothing (a retry counts once)");
  await add(batch(), T, [{ id: S1, seconds: 400 }, { id: S1, seconds: 100 }], at("20:05"));
  check(await secs(S1) === 800, "a new batch adds (repeated ids summed)");
  check(await add(batch(), shift(-2), [{ id: S1, seconds: 60 }], at("20:05")) === 0, "a day other than today or yesterday is ignored");
  await add(batch(), shift(-1), [{ id: S3, seconds: 9999 }], at("00:02"));
  check(await secs(S3, shift(-1)) === 3600, "yesterday (a flush just after midnight) is taken; an entry is capped at an hour");
  check(await code(add(batch(), T, { id: S1 }, at("20:05"))) === "bad_input", "entries that are not a list are bad_input");
  check(!/995000|Voice/.test(JSON.stringify((await db.query("select * from public.shift_quest_voice_days")).rows)), "no Discord id or name in a stored row");

  // --- 15 minutes is an active day ----------------------------------------------------------------------
  const visited = async (who: string, day = T) => scalar<boolean>(db, "select public.shift_quest__visited_on($1::uuid, $2::date)", [await mid(who), day]);
  check(await visited(S1) === false, "13 minutes 20 seconds: not yet an active day");
  await add(batch(), T, [{ id: S1, seconds: 100 }], at("20:10"));
  check(await secs(S1) === 900 && await visited(S1) === true, "15 minutes: an active day (visited_on, so the daily DM skips them)");
  const pieces = async (who: string) => scalar<number>(db, "select public.shift_quest__build_line_days($1::uuid, $2::date, $3::date)", [await mid(who), shift(-3), T]);
  check(await pieces(S1) === 1, "it earns a build piece");
  await db.query("insert into public.shift_quest_progress (member_id, kind, changed, learned) values ($1, 'note', 'x', 'บันทึกสั้นๆ วันนี้ได้ลอง')", [ids[S1]]);
  await db.query("insert into public.shift_quest_update_bookings (member_id, day, attended_at) values ($1, $2, now())", [ids[S1], T]);
  check(await pieces(S1) === 1, "a daily line and an attended round the same day: still one piece");
  check(await pieces(S3) === 1, "S3's hour yesterday earned one too");
  let turnout = await scalar<Json>(db, "select public.shift_quest__island_turnout($1::date)", [T]);
  check(turnout.count === 2 && turnout.students === 2, "the lanterns: S1 today and S3 yesterday, one each", turnout);
  await add(batch(), T, [{ id: S2, seconds: 600 }], at("20:12"));
  turnout = await scalar<Json>(db, "select public.shift_quest__island_turnout($1::date)", [T]);
  check(turnout.count === 3, "S2 reaches 15 minutes: one more lantern", turnout);

  // --- What students see ----------------------------------------------------------------------------------
  await add(batch(), T, [{ id: S2, seconds: 300 }], at("20:15"));
  const live = async (who: string, when: string) => scalar<boolean>(db, "select public.shift_quest__together_team_live($1::uuid, $2::timestamptz)", [await mid(who), when]);
  check(await live(S1, at("20:18")) === true, "a teammate counted 3 minutes ago: the team is together now");
  check(await live(S1, at("20:22")) === false, "7 minutes later: not any more");
  check(await live(S3, at("20:18")) === false, "another team never sees it");
  const mins = async (who: string, day = T) => scalar<number>(db, "select public.shift_quest__together_team_minutes($1::uuid, $2::date)", [await mid(who), day]);
  check(await mins(S1) === 20 && await mins(S2) === 20, "the team's minutes: the longest any teammate spent together (S2, 20 minutes)");
  check(await mins(S3) === 0 && await mins(S3, shift(-1)) === 60, "S3 has no team: their own minutes");
  const read = await call<Json>(web, "shift_quest_together", S1);
  check(keys(read) === "live,team_minutes,today_minutes" && read.today_minutes === 15 && read.team_minutes === 20 && typeof read.live === "boolean",
    "the website's read: own minutes, the team's, live; never who", read);
  const staff = await call<Json>(web, "shift_quest_together", R1);
  check(staff.today_minutes === 0 && staff.team_minutes === 0 && staff.live === false, "staff read zeros", staff);
  check(await code(call(web, "shift_quest_together", NOBODY)) === "not_started", "an unknown caller is not_started");
  const mine = await scalar<Json>(db, "select public.shift_quest__daily_mine($1::uuid, $2::date)", [ids[S3], T]);
  check(mine.together === 60, "the daily DM: the team's minutes yesterday", mine);
  const none = await scalar<Json>(db, "select public.shift_quest__daily_mine($1::uuid, $2::date)", [ids[S1], T]);
  check(none.together === undefined, "no minutes yesterday: no together fact", none);

  // --- Retention ----------------------------------------------------------------------------------------
  await db.query("insert into public.shift_quest_voice_flushes (batch_id, at) values ('00000000-0000-4000-8000-ffffffffffff', now() - interval '3 days')");
  await db.query("insert into public.shift_quest_voice_days (member_id, day, seconds) values ($1, $2::date - 200, 60)", [ids[S3], T]);
  await add(batch(), T, [], at("20:30"));
  check(await count("select count(*) from public.shift_quest_voice_flushes where at < now() - interval '2 days'") === 0, "flush ids older than 2 days are deleted");
  check(await count("select count(*) from public.shift_quest_voice_days where day < $1::date - 180", [T]) === 0, "day rows older than 180 days are deleted");
  // An erased member: no Discord id any more, so no flush can add to their rows; erased members are left out of the counts.
  await db.query("update public.shift_quest_members set discord_user_id = null, display_name = null, erased_at = now() where id = $1", [ids[S2]]);
  check(await add(batch(), T, [{ id: S2, seconds: 60 }], at("20:31")) === 0, "an erased member is never written again");
  turnout = await scalar<Json>(db, "select public.shift_quest__island_turnout($1::date)", [T]);
  check(turnout.count === 2, "and no longer lights a lantern", turnout);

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
