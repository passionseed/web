/**
 * SHIFT High Island: the peer update round at the campfire (20261130140000_shift_quest_update_round).
 *   * the settings: update_round_enabled on, update_round_time 19:10; /admin feature update_round; admin status;
 *   * a night has a round only with the switch on and an active season covering it;
 *   * the open night: tonight before its round time, else tomorrow (when tomorrow has a round);
 *   * the state at fixed times: phase open / live / over, the total booked, never who; staff read can_book false;
 *   * booking: students only, consent, only the open night, idempotent, audited; cancelling before the round only;
 *   * the bot's read: the booked Discord ids (students only, sorted), the window, due; claim and mark;
 *   * attendance: booked students in the room from 19:05 to 19:45 (+15 s), once, never anyone else;
 *   * an attended round is an active day (visited_on) and a lantern (turnout), one per student per day;
 *   * the daily DM's round fact while tonight is still bookable;
 *   * the grants: the state, book and cancel the website's, the round, claim, mark and attendance the bot's,
 *     the helpers nobody's.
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
const ADMIN = "994000000000000001";
const R1 = "994000000000000002"; // a reviewer
const S1 = "994000000000000011";
const S2 = "994000000000000012";
const S3 = "994000000000000013"; // never books
const S4 = "994000000000000014"; // erased after booking
const PENDING = "994000000000000090"; // known, has not finished /start
const NOBODY = "994099999999999999";
const STUDENTS = [S1, S2, S3, S4];
const NEWS = "994000000000000700";
const ROOM = "994000000000000701";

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
  const epoch = (hhmm: string, date = T) => Date.parse(at(hhmm, date)) / 1000;
  const ids: Record<string, string> = {};
  const mid = async (discord: string) => {
    if (!ids[discord]) ids[discord] = await scalar<string>(db, "select id::text from public.shift_quest_members where discord_user_id = $1", [discord]);
    return ids[discord];
  };
  const state = async (who: string, when: string) =>
    scalar<Json | null>(db, "select public.shift_quest__update_state($1::uuid, $2::timestamptz)", [await mid(who), when]);
  const openDay = (when: string) => scalar<string | null>(db, "select public.shift_quest__update_open_day($1::timestamptz)::text", [when]);
  const today = (when: string) => scalar<Json | null>(db, "select public.shift_quest__update_today($1::timestamptz)", [when]);
  const attend = (day: string, list: string[] | null, when: string) =>
    scalar<number | null>(db, "select public.shift_quest__update_attend($1::date, $2::text[], $3::timestamptz)", [day, list, when]);
  const claim = (day: string, channel: string, when: string) =>
    scalar<string | null>(db, "select public.shift_quest__update_claim($1::date, $2, $3::timestamptz)", [day, channel, when]);
  const book = async (who: string, day: string) =>
    db.query("insert into public.shift_quest_update_bookings (member_id, day) values ($1, $2) on conflict do nothing", [await mid(who), day]);
  const audits = (action: string) => count("select count(*) from public.shift_quest_audit where action = $1", [action]);

  // --- Grants -------------------------------------------------------------------------------------------
  const FNS: [string, "bot" | "web"][] = [
    ["shift_quest_update_round(text)", "web"],
    ["shift_quest_update_book(text,date)", "web"],
    ["shift_quest_update_cancel(text,date)", "web"],
    ["shift_quest_update_today()", "bot"],
    ["shift_quest_update_claim(date,text)", "bot"],
    ["shift_quest_update_mark(date,text,text)", "bot"],
    ["shift_quest_update_attended(date,text[])", "bot"],
  ];
  const HELPERS = [
    "shift_quest__update_at(date,text)", "shift_quest__update_day_on(date)",
    "shift_quest__update_open_day(timestamp with time zone)", "shift_quest__update_booked(date)",
    "shift_quest__update_count(date)", "shift_quest__update_may_book(uuid)",
    "shift_quest__update_state(uuid,timestamp with time zone)", "shift_quest__update_due(date,timestamp with time zone)",
    "shift_quest__update_today(timestamp with time zone)", "shift_quest__update_claim(date,text,timestamp with time zone)",
    "shift_quest__update_attend(date,text[],timestamp with time zone)", "shift_quest__visited_on(uuid,date)",
    "shift_quest__island_turnout(date)", "shift_quest__daily_island(date)",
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
    check(g?.bot === (who === "bot") && g.web === (who === "web") && !g.anon && !g.authenticated && g.service_role && g.definer && g.pinned,
      `${sig}: ${who === "bot" ? "the bot's only" : "the website's only"}`, g);
  }
  for (const sig of HELPERS) {
    const g = await grants(sig);
    check(g && !g.bot && !g.web && !g.anon && !g.authenticated && !g.service_role && g.pinned, `${sig}: a helper no login runs`, g);
  }
  for (const table of ["shift_quest_update_bookings", "shift_quest_update_posts"]) {
    const t = (await db.query(
      `select c.relrowsecurity as rls,
              has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('authenticated', c.oid, 'SELECT') as api,
              has_table_privilege('shift_quest_bot', c.oid, 'SELECT') or has_table_privilege('shift_quest_web', c.oid, 'SELECT') as logins
       from pg_class c where c.oid = $1::regclass`, [`public.${table}`],
    )).rows[0];
    check(t.rls && !t.api && !t.logins, `${table}: row level security on, no Data API or login privilege`, t);
  }

  // --- Columns ------------------------------------------------------------------------------------------
  const cols = (await db.query(
    `select column_name as col, is_nullable, column_default from information_schema.columns
     where table_schema = 'public' and table_name = 'shift_quest_settings' and column_name like 'update\\_round\\_%' order by 1`,
  )).rows;
  check(JSON.stringify(cols) === JSON.stringify([
    { col: "update_round_enabled", is_nullable: "NO", column_default: "true" },
    { col: "update_round_time", is_nullable: "NO", column_default: "'19:10:00'::time without time zone" },
  ]), "the settings: update_round_enabled true, update_round_time 19:10", cols);
  check(await code(db.query("update public.shift_quest_settings set update_round_time = '23:00' where id")) !== "ok",
    "a round time outside 17:00 to 21:00 is refused");
  const bookingCols = (await db.query(
    `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'shift_quest_update_bookings' order by ordinal_position`,
  )).rows.map((r) => r.column_name).join(",");
  check(bookingCols === "member_id,day,created_at,attended_at", "bookings hold a member id, a day and two times, nothing else", bookingCols);

  // --- Fixtures -----------------------------------------------------------------------------------------
  await db.query("update public.shift_quest_settings set consent_required = false, reminders_enabled = false where id");
  await call(db, "shift_quest_bootstrap_admin", ADMIN, "Round Admin");
  await call(bot, "shift_quest_admin_role", ADMIN, R1, "Round Reviewer", "reviewer", true);
  for (const id of STUDENTS) await call(web, "shift_quest_start", id, `Round ${id.slice(-2)}`, null);
  await db.query("insert into public.shift_quest_members (discord_user_id, display_name) values ($1, 'Round Pending')", [PENDING]);
  await db.query("update public.shift_quest_members set onboarded_at = now() - interval '30 days' where discord_user_id = any($1)",
    [[...STUDENTS, ADMIN, R1]]);
  await db.query("delete from public.shift_quest_seasons");
  for (const id of [...STUDENTS, ADMIN, R1, PENDING]) await mid(id);
  await db.query("delete from public.shift_quest_progress");

  // --- Which nights have a round ------------------------------------------------------------------------
  check(await openDay(at("12:00")) === null && await state(S1, at("12:00")) === null && await today(at("19:00")) === null,
    "no active season: no round, no open night, no state");
  await db.query(
    "insert into public.shift_quest_seasons (name, starts_on, ends_on, demo_day, status) values ('Round Season', $1::date - 3, $1::date + 1, $1::date + 1, 'active')",
    [T],
  );
  check(await openDay(at("12:00")) === T, "before 19:10 the open night is tonight");
  check(await openDay(at("19:09:59")) === T && await openDay(at("19:10")) === shift(1), "from 19:10 it is tomorrow");
  check(await openDay(at("19:10", shift(1))) === null, "on the season's last night, after its round: none (the season ends)");
  check(await openDay(at("12:00", shift(-4))) === shift(-3), "the day before the season starts: its first night");
  check(await openDay(at("12:00", shift(-5))) === null, "two days before: none yet");
  await db.query("update public.shift_quest_settings set update_round_enabled = false where id");
  check(await openDay(at("12:00")) === null && await today(at("19:05")) === null, "the switch off: no round");
  await db.query("update public.shift_quest_settings set update_round_enabled = true where id");

  // /admin feature update_round and the admin status.
  let status = await call<Json>(bot, "shift_quest_admin_set", ADMIN, "update_round", "off");
  check(status.settings.update_round_enabled === false && status.settings.update_round_time === "19:10" && await audits("settings_update_round") === 1,
    "/admin feature update_round off: admin status shows it off and the time, audited settings_update_round", status.settings);
  status = await call<Json>(bot, "shift_quest_admin_set", ADMIN, "update_round", "on");
  check(status.settings.update_round_enabled === true, "and on again", status.settings);

  // --- The state ----------------------------------------------------------------------------------------
  let st = await state(S1, at("18:00"));
  check(keys(st) === "can_book,next,time,today,tonight" && st!.time === "19:10" && st!.today === T && st!.can_book === true && st!.next === null,
    "before the round: {time, today, can_book, tonight, next null}", st);
  check(keys(st!.tonight) === "attended,booked,count,day,end_at,phase,round_at" && st!.tonight.phase === "open"
    && st!.tonight.count === 0 && st!.tonight.booked === false
    && st!.tonight.round_at === epoch("19:10") && st!.tonight.end_at === epoch("19:45"),
    "tonight: open, nobody booked, round at 19:10, ends 19:45", st!.tonight);
  check((await state(S1, at("19:20")))!.tonight.phase === "live" && (await state(S1, at("19:45")))!.tonight.phase === "over",
    "live from 19:10, over from 19:45");
  st = await state(S1, at("19:20"));
  check(st!.next?.day === shift(1) && st!.next.booked === false && st!.next.count === 0, "after 19:10: next is tomorrow", st!.next);
  check((await state(R1, at("18:00")))!.can_book === false, "staff read the totals with can_book false");

  // --- Booking through the website (now()) --------------------------------------------------------------
  const open = await openDay(new Date().toISOString());
  for (const who of [NOBODY, null, PENDING]) {
    check(await code(call(web, "shift_quest_update_round", who)) === "not_started", `state: ${String(who)} is not_started`);
    check(await code(call(web, "shift_quest_update_book", who, open)) === "not_started", `book: ${String(who)} is not_started`);
  }
  check(await code(call(web, "shift_quest_update_book", R1, open)) === "not_allowed", "staff cannot book (not_allowed)");
  check(await code(call(web, "shift_quest_update_book", S1, null)) === "bad_input", "a missing day is bad_input");
  check(await code(call(web, "shift_quest_update_book", S1, shift(-1))) === "round_closed", "yesterday is round_closed");
  check(await code(call(web, "shift_quest_update_book", S1, shift(5))) === "round_closed", "a night that is not the open one is round_closed");
  await db.query("update public.shift_quest_settings set consent_required = true where id");
  check(await code(call(web, "shift_quest_update_book", S1, open)) === "consent_required", "consent required and none on file: consent_required");
  await db.query("update public.shift_quest_settings set consent_required = false where id");
  if (open) {
    const mine = await call<Json>(web, "shift_quest_update_book", S1, open);
    const night = open === T ? mine.tonight : mine.next;
    check(night?.booked === true && night.count === 1 && await audits("update_book") === 1, "a student books the open night, audited update_book", mine);
    await call(web, "shift_quest_update_book", S1, open);
    check(await count("select count(*) from public.shift_quest_update_bookings where day = $1", [open]) === 1 && await audits("update_book") === 1,
      "booking twice changes nothing");
    const back = await call<Json>(web, "shift_quest_update_cancel", S1, open);
    const after = open === T ? back.tonight : back.next;
    check(after?.booked === false && after.count === 0 && await audits("update_cancel") === 1, "cancel gives the seat back, audited update_cancel", back);
    check(await code(call(web, "shift_quest_update_cancel", S1, open)) === "ok" && await audits("update_cancel") === 1,
      "cancelling a seat not booked changes nothing");
  } else {
    check(false, "the test season covers today, so there is an open night", open);
  }
  check(await code(call(web, "shift_quest_update_cancel", S1, shift(-1))) === "round_closed", "a past night cannot be cancelled (round_closed)");
  const read = await call<Json>(web, "shift_quest_update_round", S1);
  check(read !== null && read.time === "19:10", "the website's read answers the state", read);

  // --- Totals, never who --------------------------------------------------------------------------------
  await book(S1, T);
  await book(S2, T);
  await book(S4, T);
  // A staff booking (a row written by hand) never counts and never reaches the bot.
  await db.query("insert into public.shift_quest_update_bookings (member_id, day) values ($1, $2)", [ids[R1], T]);
  st = await state(S3, at("18:00"));
  check(st!.tonight.count === 3 && st!.tonight.booked === false, "another student sees the total (3 students), not who", st!.tonight);
  check(!/9940|Round/.test(JSON.stringify(st)), "the state carries no Discord id and no name", st);
  await db.query("update public.shift_quest_members set discord_user_id = null, display_name = null, erased_at = now() where id = $1", [ids[S4]]);
  check((await state(S3, at("18:00")))!.tonight.count === 2, "an erased member is no longer counted");

  // --- The bot's read, claim and mark ------------------------------------------------------------------
  await db.query("update public.shift_quest_settings set news_channel_id = $1, coworking_channel_id = $2 where id", [NEWS, ROOM]);
  let r = await today(at("19:04"));
  check(keys(r) === "booked,channel_id,coworking_channel_id,day,due,end_at,message_channel_id,message_id,ping_at,round_at",
    "the bot's read: {day, ping_at, round_at, end_at, channel_id, coworking_channel_id, booked, due, message_id, message_channel_id}", r);
  check(r!.ping_at === epoch("19:05") && r!.round_at === epoch("19:10") && r!.end_at === epoch("19:45"), "ping 19:05, round 19:10, end 19:45", r);
  check(JSON.stringify(r!.booked) === JSON.stringify([{ id: S1, attended: false }, { id: S2, attended: false }].sort((a, b) => a.id.localeCompare(b.id))),
    "booked: the students' Discord ids, sorted; never staff or the erased", r!.booked);
  check(r!.due === false, "not due before 19:05");
  check((await today(at("19:05")))!.due === true && (await today(at("19:44")))!.due === true && (await today(at("19:45")))!.due === false,
    "due from 19:05 until 19:45");
  check(await claim(T, NEWS, at("19:04")) === null, "no claim before 19:05");
  check(await code(claim(T, "nope", at("19:05"))) === "bad_input", "a channel that is not a snowflake is bad_input");
  check(await claim(T, NEWS, at("19:05")) === "new", "the first claim is new");
  check(await claim(T, NEWS, at("19:06")) === null && (await today(at("19:06")))!.due === false, "claimed in the last 3 minutes: not due");
  check(await claim(T, NEWS, at("19:08")) === "stale", "3 minutes later and never marked: stale");
  const m1 = await call<string>(bot, "shift_quest_update_mark", T, NEWS, "994000000000000801");
  const m2 = await call<string>(bot, "shift_quest_update_mark", T, NEWS, "994000000000000802");
  check(m1 === "994000000000000801" && m2 === m1, "mark is compare-and-set: a second process gets the first id");
  r = await today(at("19:20"));
  check(r!.message_id === m1 && r!.message_channel_id === NEWS && r!.due === false, "the recorded message is read back, no longer due", r);
  check(await code(call(bot, "shift_quest_update_mark", T, NEWS, "x")) === "bad_input", "a message id that is not a snowflake is bad_input");
  const live = await call<Json | null>(bot, "shift_quest_update_today");
  check(live?.day === T, "the bot's function answers tonight's round (the test season covers today)", live);
  // Nobody booked on another night: never due, so no message.
  check((await today(at("19:05", shift(1))))!.due === false, "a night nobody booked is never due");

  // --- Attendance ---------------------------------------------------------------------------------------
  check(await attend(T, [S1], at("19:04")) === null && await attend(T, [S1], at("19:45:15")) === null,
    "outside 19:05 to 19:45 (+15 s): nothing is marked");
  check(await attend(shift(-1), [S1], at("19:20")) === null, "a check for another night (an old tick) is left alone");
  check(await attend(T, [S1, S3, R1, "not-an-id"], at("19:06")) === 1, "a booked student in the room is marked; a student who did not book, staff and junk are not");
  check(await attend(T, [S1, S2], at("19:30")) === 1, "one more (S2); S1 stays marked once");
  const firstSeen = await scalar<string>(db, "select attended_at::text from public.shift_quest_update_bookings where member_id = $1 and day = $2", [ids[S1], T]);
  check(Date.parse(firstSeen) === Date.parse(at("19:06")), "attended_at is the first check that saw them", firstSeen);
  check(await attend(T, [], at("19:31")) === 0 && await attend(T, null, at("19:31")) === 0, "an empty room marks nobody");
  check(await count("select count(*) from public.shift_quest_update_bookings where member_id = $1", [ids[S3]]) === 0, "S3 never booked, so no row was made");
  check(JSON.stringify((await today(at("19:40")))!.booked.map((b: Json) => b.attended)) === "[true,true]", "the bot reads who is marked");
  // Before 19:10 a cancel is allowed but never drops an attended seat; from 19:10 it is round_closed.
  await code(call(web, "shift_quest_update_cancel", S1, T));
  check(await count("select count(*) from public.shift_quest_update_bookings where member_id = $1 and day = $2 and attended_at is not null", [ids[S1], T]) === 1,
    "S1's attended seat stays");

  // --- An attended round counts as an active day and a lantern ------------------------------------------
  check(await scalar<boolean>(db, "select public.shift_quest__visited_on($1::uuid, $2::date)", [ids[S1], T]) === true,
    "visited_on: an attended round is an active day");
  check(await scalar<boolean>(db, "select public.shift_quest__visited_on($1::uuid, $2::date)", [ids[S3], T]) === false,
    "a student who neither opened nor attended is not");
  check(await scalar<boolean>(db, "select public.shift_quest__daily_active($1::uuid, $2::date)", [ids[S2], T]) === true,
    "daily_active counts the attended day, so the daily DM skips them");
  let turnout = await scalar<Json>(db, "select public.shift_quest__island_turnout($1::date)", [T]);
  check(turnout.count === 2 && turnout.students === 2, "turnout: two lanterns for two attended rounds", turnout);
  await db.query("insert into public.shift_quest_progress (member_id, kind, changed, learned) values ($1, 'note', 'x', 'บันทึกสั้นๆ วันนี้ได้ลอง')", [ids[S1]]);
  turnout = await scalar<Json>(db, "select public.shift_quest__island_turnout($1::date)", [T]);
  check(turnout.count === 2, "a daily line on the same day as an attended round is still one lantern", turnout);
  await db.query("insert into public.shift_quest_progress (member_id, kind, changed, learned) values ($1, 'note', 'x', 'บันทึกสั้นๆ วันนี้ได้ลอง')", [ids[S3]]);
  turnout = await scalar<Json>(db, "select public.shift_quest__island_turnout($1::date)", [T]);
  check(turnout.count === 3 && turnout.students === 3, "a daily line alone still lights one", turnout);
  await db.query("update public.shift_quest_update_bookings set attended_at = now() where member_id = $1 and day = $2", [ids[R1], T]);
  check((await scalar<Json>(db, "select public.shift_quest__island_turnout($1::date)", [T])).count === 3, "staff never light a lantern");

  // --- The daily DM's round fact ------------------------------------------------------------------------
  const bookable = Date.now() < epoch("19:10") * 1000;
  let isl = await scalar<Json>(db, "select public.shift_quest__daily_island($1::date)", [T]);
  check(bookable
    ? isl.round?.at === "19:10" && isl.round.until === epoch("19:10") && keys(isl.round) === "at,until"
    : isl.round === undefined,
    bookable ? "while tonight is bookable the DM's island facts carry round {at, until}" : "after tonight's round time the DM carries no round", isl);
  await db.query("update public.shift_quest_settings set update_round_enabled = false where id");
  isl = await scalar<Json>(db, "select public.shift_quest__daily_island($1::date)", [T]);
  check(isl.round === undefined && (typeof isl.active === "number" || typeof isl.lanterns === "object"), "the switch off: no round fact, the island facts as before", isl);
  check(await code(call(web, "shift_quest_update_book", S2, open)) === "round_closed", "the switch off: nothing can be booked");
  await db.query("update public.shift_quest_settings set update_round_enabled = true where id");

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
