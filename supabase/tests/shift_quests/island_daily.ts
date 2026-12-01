/**
 * SHIFT High Island: opens, the daily line and its gift, the lanterns'
 * turnout and the admin totals (20261130100000_shift_quest_island_daily).
 * Every student call goes through shift_quest_web, as the website makes it.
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

// Synthetic Discord IDs and names.
const ADMIN = "930000000000000001";
const A = "940000000000000001"; // project one, with B
const B = "940000000000000002"; // A's teammate
const C = "940000000000000003"; // no project
const R = "940000000000000004"; // a student made a reviewer: staff, never counted
const PENDING = "940000000000000008"; // known, has not finished /start, holds no role
const NOBODY = "949999999999999999";
const NAMES: Record<string, string> = {
  [ADMIN]: "Daily Admin", [A]: "Daily Aye", [B]: "Daily Bee", [C]: "Daily Cee", [R]: "Daily Arr",
};
const ENTRY = [
  "shift_quest_island_open(text,text)",
  "shift_quest_island_daily(text)",
  "shift_quest_day_gift(text)",
  "shift_quest_admin_island_opens(text,date,date)",
];
const HELPERS = [
  "shift_quest__line_days(uuid)",
  "shift_quest__island_turnout(date)",
  "shift_quest__island_opens_totals(date,date)",
  // 20261130130000_shift_quest_island_glue: the social hooks filled, the shared line-day list.
  "shift_quest__visited_on(uuid,date)",
  "shift_quest__lanterns(date)",
  "shift_quest__line_day_list(uuid)",
  "shift_quest__build_line_days(uuid,date,date)",
];
const LINE = "วันนี้คุยกับลูกค้า 2 คน";
const SHORT = "สั้นไป";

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

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "ok";
  } catch (error) {
    const message = (error as Error).message;
    const match = /^sq:([a-z_]+)/.exec(message);
    return match ? match[1] : message;
  }
}

async function sqlstate(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "ok";
  } catch (error) {
    return (error as { code?: string }).code ?? (error as Error).message;
  }
}

async function scalar<T = any>(c: Client, sql: string, args: unknown[] = []): Promise<T> {
  const { rows } = await c.query(sql, args);
  return Object.values(rows[0])[0] as T;
}

async function main(): Promise<void> {
  const db = await connect(adminUrl!); // superuser: fixtures and inspection only
  const bot = await connect(botUrl!); // shift_quest_bot: onboarding and invites, as Discord does them
  const web = await connect(webUrl!); // shift_quest_web: every student call, as the website makes it

  const memberId = (who: string) => scalar<string>(db, "select id from public.shift_quest_members where discord_user_id = $1", [who]);
  const today = () => scalar<string>(db, "select to_char(public.shift_quest__bkk_today(), 'YYYY-MM-DD')");
  const open = (who: string | null, src: string | null = null) => call<boolean>(web, "shift_quest_island_open", who, src);
  const daily = (who: string | null) => call<Json>(web, "shift_quest_island_daily", who);
  const gift = (who: string) => call<Json>(web, "shift_quest_day_gift", who);
  const write = (who: string, learned: string | null) =>
    call<string>(web, "shift_quest_progress_add", who, "บันทึกจากเกาะ", learned, null, null, null, "private", null);
  const totals = (who: string, from: string | null = null, to: string | null = null) =>
    call<Json>(web, "shift_quest_admin_island_opens", who, from, to);
  /** A daily line `days` Bangkok days ago, written directly as only the clock could. */
  const lineAgo = async (who: string, days: number, learned = LINE) =>
    db.query(
      `insert into public.shift_quest_progress (member_id, kind, changed, learned, visibility, created_at)
       values ($1, 'note', 'บันทึกจากเกาะ', $2, 'private', public.shift_quest__bkk_start(public.shift_quest__bkk_today() - $3::int) + interval '3 hours')`,
      [await memberId(who), learned, days],
    );
  const openAgo = async (who: string, days: number) =>
    db.query(
      "insert into public.shift_quest_island_opens (member_id, bangkok_day) values ($1, public.shift_quest__bkk_today() - $2::int) on conflict do nothing",
      [await memberId(who), days],
    );

  // --- Privileges ----------------------------------------------------------------------------------
  for (const sig of ENTRY) {
    const g: Json = (await db.query(
      `select has_function_privilege('shift_quest_web', $1::regprocedure, 'EXECUTE') as web,
              has_function_privilege('shift_quest_bot', $1::regprocedure, 'EXECUTE') as bot,
              has_function_privilege('anon', $1::regprocedure, 'EXECUTE') as anon,
              has_function_privilege('authenticated', $1::regprocedure, 'EXECUTE') as authenticated,
              p.prosecdef as definer, coalesce(p.proconfig, '{}') @> array['search_path=public'] as pinned
       from pg_proc p where p.oid = $1::regprocedure`, [`public.${sig}`])).rows[0];
    check(g.web && !g.bot && !g.anon && !g.authenticated && g.definer && g.pinned,
      `${sig}: security definer, pinned search_path, the website's only`, g);
  }
  for (const sig of HELPERS) {
    const g: Json = (await db.query(
      `select has_function_privilege('shift_quest_web', $1::regprocedure, 'EXECUTE') as web,
              has_function_privilege('shift_quest_bot', $1::regprocedure, 'EXECUTE') as bot,
              has_function_privilege('anon', $1::regprocedure, 'EXECUTE') as anon,
              p.prosecdef as definer
       from pg_proc p where p.oid = $1::regprocedure`, [`public.${sig}`])).rows[0];
    check(!g.web && !g.bot && !g.anon && g.definer, `${sig}: a helper nobody but definer functions runs`, g);
  }
  const table: Json = (await db.query(
    `select c.relrowsecurity as rls,
            has_table_privilege('shift_quest_web', c.oid, 'SELECT, INSERT, UPDATE, DELETE') as web,
            has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE') as anon,
            has_table_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE, DELETE') as authenticated,
            (select count(*) from pg_policy p where p.polrelid = c.oid)::int as policies
     from pg_class c where c.oid = 'public.shift_quest_island_opens'::regclass`)).rows[0];
  check(table.rls && !table.web && !table.anon && !table.authenticated && table.policies === 0,
    "shift_quest_island_opens: RLS on, no policies, no direct access", table);
  check((await sqlstate(call(bot, "shift_quest_island_open", A, null))) === "42501", "the bot cannot record an open");

  // --- Who may call ----------------------------------------------------------------------------------
  check(await code(open(NOBODY)) === "not_started", "an unknown caller cannot record an open");
  check(await code(open(null)) === "not_started", "a null caller cannot record an open");
  check(await code(daily(NOBODY)) === "not_started", "an unknown caller cannot read the daily state");
  await db.query("insert into public.shift_quest_members (discord_user_id, display_name) values ($1, 'Daily Pending')", [PENDING]);
  check(await code(open(PENDING)) === "not_started", "a member who has not finished /start records no open");
  check(await code(daily(PENDING)) === "not_started", "nor reads the daily state");

  // --- Fixtures --------------------------------------------------------------------------------------
  await db.query("update public.shift_quest_settings set consent_required = false where id");
  // The update round's fact in the daily island (20261130140000) follows the real clock: update_round.ts tests it, so it is off here.
  await db.query("update public.shift_quest_settings set update_round_enabled = false where id");
  await call(db, "shift_quest_bootstrap_admin", ADMIN, NAMES[ADMIN]);
  for (const id of [A, B, C, R]) await call(bot, "shift_quest_start", id, NAMES[id], false);
  await db.query("update public.shift_quest_members set roles = array['reviewer'] where discord_user_id = $1", [R]);
  const p1: string = await call(web, "shift_quest_project_create", A, "Daily One", "software", null);
  await call(bot, "shift_quest_project_invite", A, p1, B);
  await call(web, "shift_quest_project_respond", B, p1, true);

  // --- Opens -----------------------------------------------------------------------------------------
  check(await open(A, "reminder") === true, "the day's first open is recorded");
  check(await open(A, "home") === false, "a second open the same day changes nothing");
  const row: Json = (await db.query(
    "select bangkok_day::text as day, src from public.shift_quest_island_opens where member_id = $1", [await memberId(A)])).rows[0];
  check(row.day === await today() && row.src === "reminder", "one row for today, with the first open's src", row);
  check(await open(B, "anything") === true, "an unknown src is recorded as no src");
  check(await scalar(db, "select src from public.shift_quest_island_opens where member_id = $1", [await memberId(B)]) === null,
    "an unknown src is null");
  check(await open(R) === true, "staff opens are recorded (and never counted)");

  // --- The daily line --------------------------------------------------------------------------------
  let state = await daily(A);
  check(state.line_today === false && state.line_days === 0, "before any line: not today, 0 days", state);
  check(state.turnout === null, "no active season: no turnout", state);
  check(JSON.stringify(await gift(A)) === JSON.stringify({ gift: null, line: false }), "no line today: no gift");
  await write(A, SHORT);
  check((await daily(A)).line_today === false, "a line under 10 characters is not a daily line");
  check((await gift(A)).gift === null, "and earns no gift");
  const stage = async () => Number((await call<Json>(web, "shift_quest_island", A)).project?.stage ?? -1);
  const stageBefore = await stage();
  await write(A, LINE);
  state = await daily(A);
  check(state.line_today === true && state.line_days === 1, "a 10+ character note is today's line", state);
  const g1 = await gift(A);
  check(g1.line === true && typeof g1.gift?.id === "string" && Array.isArray(g1.gift.options) && g1.gift.options.length === 3,
    "the day's first line earns the team a gift of 3 looks", g1);
  check(await scalar(db, "select source from public.shift_quest_tree_gifts where id = $1", [g1.gift.id]) === `day:${await today()}`,
    "its source is day:<today>");
  check((await gift(A)).gift === null, "asking again the same day gives nothing more");
  await write(B, LINE);
  const g2 = await gift(B);
  check(g2.line === true && g2.gift === null, "a teammate's line the same day: the team already has today's gift", g2);
  check(await stage() === stageBefore, "a daily line and its gift never change the tree's stage");
  await write(C, LINE);
  check(JSON.stringify(await gift(C)) === JSON.stringify({ gift: null, line: true }), "no project: a line but no gift");

  // --- Line days -------------------------------------------------------------------------------------
  await lineAgo(A, 1);
  await lineAgo(A, 1, "อีกบรรทัดของเมื่อวาน");
  await lineAgo(A, 3);
  await lineAgo(A, 4, SHORT);
  check((await daily(A)).line_days === 3, "line_days counts distinct Bangkok days with a 10+ character note");
  check(await scalar<number>(db, "select public.shift_quest__line_days($1)", [await memberId(A)]) === 3,
    "shift_quest__line_days(member) gives the same count");
  check(await scalar<number>(db, "select public.shift_quest__line_days(gen_random_uuid())") === 0,
    "an unknown member has 0 line days");

  check(await scalar(db, "select public.shift_quest__lanterns(public.shift_quest__bkk_today())") === null,
    "glue: no active season, no lanterns for the daily DM");

  // --- Turnout (the lanterns) ------------------------------------------------------------------------
  // Demo day 3 days from today: this week is demo day and the 6 days before it, so today and
  // the last 3 days are in it (the season started 30 days ago).
  await db.query(
    "insert into public.shift_quest_seasons (name, starts_on, ends_on, demo_day, status) values ('Daily Season', $1::date - 30, $1::date + 10, $1::date + 3, 'active')",
    [await today()],
  );
  let turnout = (await daily(C)).turnout;
  // Today: A, B, C. Yesterday: A. 3 days ago: A. Staff and the short line never count.
  check(turnout && turnout.count === 5 && turnout.students === 3 && turnout.target === 32,
    "turnout counts student-days with a daily line this week, target 32", turnout);
  const day = (offset: number) => scalar<string>(db, "select to_char(public.shift_quest__bkk_today() + $1::int, 'YYYY-MM-DD')", [offset]);
  check(turnout.from === await day(-3) && turnout.to === await day(3), "this week ends on demo day", turnout);
  await db.query("update public.shift_quest_members set roles = array['reviewer'] where discord_user_id = $1", [C]);
  await call(db, "shift_quest_progress_add", R, "x", LINE, null, null, null, "private", null);
  turnout = (await daily(A)).turnout;
  check(turnout.count === 4 && turnout.students === 2, "staff lines are never counted, even a student who became staff", turnout);
  await db.query("update public.shift_quest_members set roles = '{}' where discord_user_id = $1", [C]);
  // Demo day 10 days away: this week is demo day - 13 to demo day - 7, so today and the 3 days before.
  await db.query("update public.shift_quest_seasons set demo_day = public.shift_quest__bkk_today() + 10, ends_on = public.shift_quest__bkk_today() + 12 where name = 'Daily Season'");
  turnout = (await daily(A)).turnout;
  check(turnout.from === await day(-3) && turnout.to === await day(3), "weeks are counted back from demo day", turnout);
  await db.query("update public.shift_quest_seasons set demo_day = public.shift_quest__bkk_today() + 9 where name = 'Daily Season'");
  turnout = (await daily(A)).turnout;
  check(turnout.from === await day(-4) && turnout.to === await day(2) && turnout.count === 5,
    "a week edge moves with demo day", turnout);
  await db.query("update public.shift_quest_seasons set starts_on = public.shift_quest__bkk_today() - 1 where name = 'Daily Season'");
  turnout = (await daily(A)).turnout;
  check(turnout.from === await day(-1) && turnout.count === 4, "the week never starts before the season", turnout);
  const out = JSON.stringify(await daily(A));
  const leaks = [...Object.values(NAMES), A, B, C, R, p1, "Daily One", LINE].filter((s) => out.includes(s));
  check(leaks.length === 0, "the daily read carries no id, name, project or text", out);

  // --- Glue (20261130130000): the social hooks and the builds count ---------------------------------
  const visited = async (who: string, offset: number) =>
    scalar<boolean>(db, "select public.shift_quest__visited_on($1, public.shift_quest__bkk_today() + $2::int)", [await memberId(who), offset]);
  check(await visited(A, 0) === true, "glue: visited_on is true on a day the member opened the island");
  check(await visited(C, 0) === false, "glue: false for a member who never opened it");
  check(await visited(A, -1) === false, "glue: false on a day without an open");
  const lanterns = await scalar<Json>(db, "select public.shift_quest__lanterns(public.shift_quest__bkk_today())");
  check(JSON.stringify(lanterns) === JSON.stringify({ lit: turnout.count, target: 32 }),
    "glue: the DM's lanterns are this season week's turnout, target 32", { lanterns, turnout });
  const dmIsland = await scalar<Json>(db, "select public.shift_quest__daily_island(public.shift_quest__bkk_today())");
  check(JSON.stringify(dmIsland) === JSON.stringify({ lanterns: { lit: turnout.count, target: 32 } }),
    "glue: the daily DM reads those lanterns", dmIsland);
  const buildDays = async (from: number | null, to: number | null) =>
    scalar<number>(db,
      "select public.shift_quest__build_line_days($1, public.shift_quest__bkk_today() + $2::int, public.shift_quest__bkk_today() + $3::int)",
      [await memberId(A), from, to]);
  check(await buildDays(-1, 0) === 2, "glue: build pieces count line days only inside the bounds (today, yesterday)");
  check(await buildDays(-3, 0) === 3, "glue: and every line day the bounds cover");
  check(await buildDays(null, 0) === 0, "glue: no bound, no pieces");
  check(await scalar<number>(db, "select public.shift_quest__line_days($1)", [await memberId(A)]) === 3,
    "glue: line_days still counts every day ever");

  // --- Admin totals ----------------------------------------------------------------------------------
  check(await code(totals(A)) === "not_authorized", "a student cannot read the admin totals");
  check(await code(totals(R)) === "not_authorized", "a reviewer cannot either");
  await openAgo(A, 1);
  await openAgo(A, 2);
  await openAgo(A, 3);
  await openAgo(B, 1);
  await openAgo(R, 1);
  await openAgo(R, 2);
  await openAgo(R, 3);
  await openAgo(A, 9); // outside the default 7 days
  const t = await totals(ADMIN);
  check(t.from === await day(-6) && t.to === await today() && t.days.length === 7, "the default range is the last 7 days", t);
  check(t.opened_any === 2 && t.opened_4plus === 1, "A opened on 4 days, B on 2, staff never counted", t);
  check(t.students === 3, "students: onboarded, not erased, no role (A, B, C)", t);
  const todayRow = t.days[t.days.length - 1];
  check(todayRow.day === await today() && todayRow.opened === 2 && todayRow.wrote === 3,
    "today: 2 students opened (A, B), 3 wrote a line (A, B, C)", todayRow);
  check(t.wrote_4plus === 0, "no student wrote on 4 days", t);
  const ranged = await totals(ADMIN, await day(-9), await day(-9));
  check(ranged.days.length === 1 && ranged.days[0].opened === 1 && ranged.opened_4plus === 0, "a one-day range", ranged);
  check(await code(totals(ADMIN, await day(0), await day(-1))) === "bad_input", "a range that runs backwards is refused");
  check(await code(totals(ADMIN, await day(-100), await day(0))) === "bad_input", "a range over 92 days is refused");
  await db.query("update public.shift_quest_members set erased_at = now(), discord_user_id = null, display_name = null where id = $1",
    [await memberId(A)]);
  const erased = await totals(ADMIN);
  check(erased.opened_any === 1 && erased.opened_4plus === 0 && erased.students === 2, "an erased member is never counted", erased);
  const totalsOut = JSON.stringify(erased);
  check(![...Object.values(NAMES), B, C, R, p1].some((s) => totalsOut.includes(s)), "the totals carry no id or name");

  await Promise.all([db.end(), bot.end(), web.end()]);
  console.log(`# ${passes} passed, ${failures} failed`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
