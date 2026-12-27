/**
 * SHIFT High Island: "คุยกับพี่", a talk with a mentor on demand (20261201220000_shift_quest_talk).
 *   * the settings: talk_enabled off, talk_from 19:00, talk_to 22:00, from before to; /admin feature talk;
 *   * the hours at fixed times, and the state (open, later_today, latest, a stale wait reads missed);
 *   * asking: students only, the switch, the hours, consent, the caller's own quest, one waiting at a time,
 *     the help caps; each request is a help request in the mentors' queue plus the staff card;
 *   * "ไปเลย": reviewers and admins only, the first answer wins, the help is claimed, the help channel post,
 *     a later answer after the wait, withdrawn or 3-hour-old requests refused;
 *   * the 15-minute sweep and its note (none for a withdrawn request);
 *   * the post's read: teammates only while the team shows its name;
 *   * the week's counts and the median minutes; the admin view, its hours and the log of who answered;
 *   * erasure (a deleted help request takes its talk row); RLS and the grants.
 *
 *   supabase/tests/shift_quests/run-local.sh
 *
 * Needs a disposable database with the shift_quest migrations applied (the
 * runner makes one). Refuses anything else: it writes committed rows.
 * All identities are synthetic.
 */
import { randomUUID } from "node:crypto";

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
const S1 = "995000000000000011"; // team with S2, both show the name
const S2 = "995000000000000012";
const S3 = "995000000000000013"; // alone
const S4 = "995000000000000014"; // for the caps and erasure
const S5 = "995000000000000015"; // consent missing
const NOBODY = "995099999999999999";
const STUDENTS = [S1, S2, S3, S4, S5];
const ROOM = "995000000000000701";
const ROOM2 = "995000000000000702";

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

async function main(): Promise<void> {
  const db = await connect(adminUrl!);
  const bot = await connect(botUrl!);
  const web = await connect(webUrl!);

  const count = async (sql: string, args: unknown[] = []) => Number(await scalar(db, sql, args));
  const T = await scalar<string>(db, "select public.shift_quest__bkk_today()::text");
  const at = (hhmm: string, date = T) => `${date}T${hhmm}+07:00`;
  const epoch = (hhmm: string, date = T) => Date.parse(at(hhmm, date)) / 1000;
  const ids: Record<string, string> = {};
  const mid = async (discord: string) => {
    if (!ids[discord]) ids[discord] = await scalar<string>(db, "select id::text from public.shift_quest_members where discord_user_id = $1", [discord]);
    return ids[discord];
  };
  const open = (when: string) => scalar<boolean>(db, "select public.shift_quest__talk_open($1::timestamptz)", [when]);
  const state = async (who: string, when: string) =>
    scalar<Json | null>(db, "select public.shift_quest__talk_state($1::uuid, $2::timestamptz)", [await mid(who), when]);
  const ask = async (who: string, kind: string, when: string, summary = "อยากเล่าว่าทำอะไรไปแล้ว", instance: string | null = null) =>
    scalar<string>(db, "select public.shift_quest__talk_ask($1::uuid, $2, $3, $4::uuid, $5::timestamptz)::text",
      [await mid(who), kind, summary, instance, when]);
  const answer = async (staff: string, talk: string, room: string, when: string) =>
    scalar<Json>(db, "select public.shift_quest__talk_answer($1::uuid, $2::uuid, $3, $4::timestamptz)", [await mid(staff), talk, room, when]);
  const sweep = (when: string) => scalar<number>(db, "select public.shift_quest__talk_sweep($1::timestamptz)", [when]);
  const week = (when: string) => scalar<Json>(db, "select public.shift_quest__talk_week($1::timestamptz)", [when]);
  const talkRow = (talk: string) => db.query("select * from public.shift_quest_talk_requests where id = $1", [talk]).then((r) => r.rows[0] as Json | undefined);
  const outbox = (dedupe: string) => db.query("select * from public.shift_quest_outbox where dedupe_key = $1", [dedupe]).then((r) => r.rows[0] as Json | undefined);
  const audits = (action: string) => count("select count(*) from public.shift_quest_audit where action = $1", [action]);

  // --- Grants -------------------------------------------------------------------------------------------
  const FNS: [string, "bot" | "web"][] = [
    ["shift_quest_talk_state(text)", "web"],
    ["shift_quest_talk_ask(text,text,text,uuid)", "web"],
    ["shift_quest_talk_answer(text,uuid,text)", "bot"],
    ["shift_quest_talk_sweep()", "bot"],
    ["shift_quest_talk_post(uuid)", "bot"],
    ["shift_quest_admin_talk(text,text,text)", "bot"],
  ];
  const HELPERS = [
    "shift_quest__talk_wait()",
    "shift_quest__talk_open(timestamp with time zone)",
    "shift_quest__talk_status(shift_quest_talk_requests,timestamp with time zone)",
    "shift_quest__talk_state(uuid,timestamp with time zone)",
    "shift_quest__talk_sweep(timestamp with time zone)",
    "shift_quest__talk_ask(uuid,text,text,uuid,timestamp with time zone)",
    "shift_quest__talk_answer(uuid,uuid,text,timestamp with time zone)",
    "shift_quest__talk_week(timestamp with time zone)",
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
  const t = (await db.query(
    `select c.relrowsecurity as rls,
            has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('authenticated', c.oid, 'SELECT') as api,
            has_table_privilege('shift_quest_bot', c.oid, 'SELECT') or has_table_privilege('shift_quest_web', c.oid, 'SELECT') as logins
     from pg_class c where c.oid = 'public.shift_quest_talk_requests'::regclass`,
  )).rows[0];
  check(t.rls && !t.api && !t.logins, "shift_quest_talk_requests: row level security on, no Data API or login privilege", t);

  // --- Columns ------------------------------------------------------------------------------------------
  const cols = (await db.query(
    `select column_name as col, is_nullable, column_default from information_schema.columns
     where table_schema = 'public' and table_name = 'shift_quest_settings' and column_name like 'talk\\_%' order by 1`,
  )).rows;
  check(JSON.stringify(cols) === JSON.stringify([
    { col: "talk_enabled", is_nullable: "NO", column_default: "false" },
    { col: "talk_from", is_nullable: "NO", column_default: "'19:00:00'::time without time zone" },
    { col: "talk_to", is_nullable: "NO", column_default: "'22:00:00'::time without time zone" },
  ]), "the settings: talk off, 19:00 to 22:00", cols);
  check(await code(db.query("update public.shift_quest_settings set talk_from = '22:30' where id")) !== "ok",
    "a start after the end is refused");
  check(await code(db.query("update public.shift_quest_settings set talk_to = '23:30' where id")) !== "ok",
    "an end after 23:00 is refused");
  const talkCols = (await db.query(
    `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'shift_quest_talk_requests' order by ordinal_position`,
  )).rows.map((r) => r.column_name).join(",");
  check(talkCols === "id,help_id,member_id,kind,status,created_at,answered_by,answered_at,room_channel_id,missed_at",
    "a talk row holds ids, a kind, a status, times and a room: no text, no name", talkCols);

  // --- Fixtures -----------------------------------------------------------------------------------------
  await db.query("update public.shift_quest_settings set consent_required = false where id");
  await call(db, "shift_quest_bootstrap_admin", ADMIN, "Talk Admin");
  await call(bot, "shift_quest_admin_role", ADMIN, R1, "Talk Reviewer", "reviewer", true);
  for (const id of STUDENTS) await call(web, "shift_quest_start", id, `Talk ${id.slice(-2)}`, false);
  for (const id of [...STUDENTS, ADMIN, R1]) await mid(id);
  const p1: string = await call(web, "shift_quest_project_create", S1, "Talk Team", "software", null);
  await call(bot, "shift_quest_project_invite", S1, p1, S2);
  await call(web, "shift_quest_project_respond", S2, p1, true);
  await db.query("update public.shift_quest_project_members set show_name = true where project_id = $1", [p1]);

  // --- Off by default -------------------------------------------------------------------------------------
  check((await call(web, "shift_quest_talk_state", S1)) === null, "switched off: the island's state is null");
  check((await code(ask(S1, "stuck", at("19:30")))) === "talk_off", "switched off: asking is refused (talk_off)");
  const status0 = await call<Json>(bot, "shift_quest_admin_status", ADMIN);
  check(status0.settings.talk_enabled === false && status0.settings.talk_from === "19:00" && status0.settings.talk_to === "22:00"
    && status0.talk?.asked === 0 && status0.talk?.median_minutes === null,
    "the admin status shows the switch, the hours and an empty week", { s: status0.settings.talk_enabled, talk: status0.talk });
  const switched = await call<Json>(bot, "shift_quest_admin_set", ADMIN, "talk", "on");
  check(switched.settings.talk_enabled === true, "/admin feature talk on switches it on");
  check((await audits("settings_talk")) === 1, "the switch is audited settings_talk");
  check((await code(call(bot, "shift_quest_admin_set", R1, "talk", "off"))) === "not_authorized", "a reviewer cannot switch it");

  // --- The hours ------------------------------------------------------------------------------------------
  check(!(await open(at("18:59"))) && (await open(at("19:00"))) && (await open(at("21:59"))) && !(await open(at("22:00"))),
    "open from 19:00 up to (not at) 22:00 Bangkok");
  const before = await state(S1, at("18:00"));
  check(before?.open === false && before.later_today === true && before.from === "19:00" && before.to === "22:00"
    && before.wait_minutes === 15 && before.latest === null, "before the hours: closed, later today, nothing asked", before);
  const after = await state(S1, at("22:30"));
  check(after?.open === false && after.later_today === false, "after the hours: closed, not later today", after);
  check((await code(ask(S1, "stuck", at("18:30")))) === "talk_closed", "asking outside the hours is refused (talk_closed)");

  // --- Asking -------------------------------------------------------------------------------------------
  check((await code(ask(S1, "chat", at("19:30")))) === "bad_input", "an unknown kind is refused");
  check((await code(ask(S1, "stuck", at("19:30"), "x", randomUUID()))) === "not_found", "someone else's (or no) quest is refused");
  check((await code(ask(S1, "stuck", at("19:30"), "   "))) !== "ok", "an empty line is refused (the island always sends one)");
  const k1 = await ask(S1, "progress", at("19:30"));
  const r1 = await talkRow(k1);
  const help1 = (await db.query("select * from public.shift_quest_help_requests where id = $1", [r1?.help_id])).rows[0];
  check(r1?.status === "waiting" && r1.kind === "progress" && r1.member_id === ids[S1], "the talk row waits", r1);
  check(help1?.visibility === "mentors" && help1.source === "student" && help1.status === "open" && help1.project_id === p1
    && help1.summary === "อยากเล่าว่าทำอะไรไปแล้ว", "it is a help request in the mentors' queue, on the team's project", help1);
  const card = await outbox(`talk:${k1}`);
  check(card?.channel_key === "staff" && card.kind === "talk_request" && card.params.talk_id === k1 && card.params.kind === "progress"
    && card.params.member_id === ids[S1] && card.params.help_id === r1?.help_id, "the staff card is queued", card);
  check((await count("select count(*) from public.shift_quest_outbox where kind = 'help_mentors'")) === 0,
    "no second, plain help card");
  check((await audits("talk_ask")) === 1, "asking is audited talk_ask");
  const again = await ask(S1, "stuck", at("19:31"));
  check(again === k1 && (await count("select count(*) from public.shift_quest_talk_requests where member_id = $1", [ids[S1]])) === 1,
    "asking again while one waits files nothing and returns the waiting one");
  const waiting = await state(S1, at("19:35"));
  check(waiting?.open === true && waiting.latest?.id === k1 && waiting.latest.status === "waiting" && waiting.latest.kind === "progress"
    && waiting.latest.asked_at === epoch("19:30") && waiting.latest.room_channel_id === null, "the state shows the waiting request", waiting);
  const stale = await state(S1, at("19:45"));
  check(stale?.latest?.status === "missed", "a request past 15 minutes reads missed before the sweep", stale?.latest);
  check((await state(S1, at("19:00", "2099-01-01")))?.latest === null, "another day's request is not today's latest");

  // The public functions: who may ask, and the island's read.
  check((await code(call(web, "shift_quest_talk_state", NOBODY))) === "not_started", "an unknown caller cannot read");
  check((await call(web, "shift_quest_talk_state", R1)) === null, "staff read null");
  check((await code(call(web, "shift_quest_talk_ask", R1, "stuck", "x", null))) === "not_allowed", "staff cannot ask (not_allowed)");
  await db.query("update public.shift_quest_settings set consent_required = true where id");
  check((await code(call(web, "shift_quest_talk_ask", S5, "stuck", "x", null))) === "help_consent",
    "without consent on file asking is refused (help_consent): the answer is a public post");
  await db.query("update public.shift_quest_settings set consent_required = false where id");

  // --- "ไปเลย" ------------------------------------------------------------------------------------------
  check((await code(call(bot, "shift_quest_talk_answer", S2, k1, ROOM))) === "not_authorized", "a student cannot answer");
  check((await code(call(bot, "shift_quest_talk_answer", R1, k1, "room"))) === "bad_input", "a room that is not a channel id is refused");
  check((await code(call(bot, "shift_quest_talk_answer", R1, randomUUID(), ROOM))) === "not_found", "an unknown request is not found");
  const first = await answer(R1, k1, ROOM, at("19:36"));
  check(first.first === true && first.room_channel_id === ROOM && first.answered_by_user_id === R1 && first.answered_at === epoch("19:36"),
    "the first answer wins: who, the room, when", first);
  const a1 = await talkRow(k1);
  check(a1?.status === "answered" && a1.answered_by === ids[R1] && a1.room_channel_id === ROOM && a1.missed_at === null, "the row is answered", a1);
  const claimed = (await db.query("select status, claimed_by from public.shift_quest_help_requests where id = $1", [a1?.help_id])).rows[0];
  check(claimed?.status === "claimed" && claimed.claimed_by === ids[R1], "the help request is claimed by the mentor", claimed);
  const post = await outbox(`talk_answered:${k1}`);
  check(post?.channel_key === "help" && post.kind === "talk_answered" && post.params.member_id === ids[S1]
    && post.params.peer_member_id === ids[R1] && post.params.room_channel_id === ROOM, "the help channel post is queued", post);
  const second = await answer(ADMIN, k1, ROOM2, at("19:37"));
  check(second.first === false && second.room_channel_id === ROOM && second.answered_by_user_id === R1,
    "a later tap changes nothing and says who went where", second);
  check((await count("select count(*) from public.shift_quest_outbox where dedupe_key like 'talk_answered:%'")) === 1, "one post only");
  check((await audits("talk_answer")) === 1, "the answer is audited once");
  const answered = await state(S1, at("19:40"));
  check(answered?.latest?.status === "answered" && answered.latest.room_channel_id === ROOM && answered.latest.answered_at === epoch("19:36"),
    "the island shows the room once answered", answered?.latest);

  // The website's ask runs at the real clock, and asking sweeps every waiting request first. Run it only
  // now that k1 (asked "today 19:30") is answered: earlier, a CI run between 19:45 and 22:00 Bangkok
  // swept k1 as missed at the real time and failed the checks above and the week below.
  const nowOpen = await scalar<boolean>(db, "select public.shift_quest__talk_open(now())");
  const pub = await code(call(web, "shift_quest_talk_ask", S5, "stuck", "x", null));
  check(nowOpen ? pub === "ok" : pub === "talk_closed", `the website's ask follows the hours now (${nowOpen ? "open" : "closed"})`, pub);
  if (nowOpen) {
    const s5 = await call<Json>(web, "shift_quest_talk_state", S5);
    check(s5?.latest?.status === "waiting" && s5.latest.kind === "stuck", "the website's ask returns the waiting request", s5);
  }
  await db.query("delete from public.shift_quest_help_requests where member_id = $1", [ids[S5]]);

  // The post's read: the teammates, only while the team shows its name.
  const read1 = await call<Json>(bot, "shift_quest_talk_post", k1);
  check(read1?.kind === "progress" && read1.room_channel_id === ROOM && JSON.stringify(read1.team_user_ids) === JSON.stringify([S2]),
    "the post pings the teammates of a team that shows its name (never the asker twice)", read1);
  await db.query("update public.shift_quest_project_members set show_name = false where project_id = $1 and member_id = $2", [p1, ids[S2]]);
  const read2 = await call<Json>(bot, "shift_quest_talk_post", k1);
  check(JSON.stringify(read2?.team_user_ids) === "[]", "a team that hides its name is never pinged", read2);
  check((await call(bot, "shift_quest_talk_post", randomUUID())) === null, "a request that is gone reads null");
  check((await code(call(web, "shift_quest_talk_post", k1))).includes("permission denied"), "the website cannot read the post");

  // --- The sweep ----------------------------------------------------------------------------------------
  const k3 = await ask(S3, "stuck", at("20:00"), "ติดเรื่อง API");
  check((await sweep(at("20:14"))) === 0 && (await talkRow(k3))?.status === "waiting", "at 14 minutes nothing is marked");
  check((await sweep(at("20:15"))) === 1, "at 15 minutes the sweep marks it");
  const m3 = await talkRow(k3);
  check(m3?.status === "missed" && m3.missed_at !== null, "missed, with the time", m3);
  const note = await outbox(`talk_missed:${k3}`);
  check(note?.channel_key === "help" && note.kind === "talk_missed" && note.params.member_id === ids[S3] && note.params.kind === "stuck",
    "the help channel's note is queued", note);
  check((await sweep(at("20:16"))) === 0, "a second sweep marks nothing");
  check((await count("select count(*) from public.shift_quest_help_requests where id = $1 and status = 'open'", [m3?.help_id])) === 1,
    "the help request stays open in the mentors' queue");
  check((await audits("talk_missed")) === 1, "the miss is audited (no actor)");
  const late = await answer(R1, k3, ROOM2, at("20:30"));
  const l3 = await talkRow(k3);
  check(late.first === true && l3?.status === "answered" && l3.missed_at !== null, "a missed request can still be answered, and keeps the miss", l3);
  const k3b = await ask(S3, "progress", at("21:00"));
  check(k3b !== k3, "after an answer the student can ask again");

  // Withdrawn and old requests.
  const k4 = await ask(S4, "stuck", at("19:10"));
  await db.query("update public.shift_quest_help_requests set status = 'withdrawn', resolved_at = now() where id = (select help_id from public.shift_quest_talk_requests where id = $1)", [k4]);
  check((await code(answer(R1, k4, ROOM, at("19:12")))) === "talk_over", "a withdrawn request cannot be answered (talk_over)");
  check((await sweep(at("19:30"))) >= 1 && !(await outbox(`talk_missed:${k4}`)), "a withdrawn request is marked with no note");
  const k4b = await ask(S4, "stuck", at("19:40"));
  check((await code(answer(R1, k4b, ROOM, at("22:41")))) === "talk_over", "a request over 3 hours old cannot be answered");

  // The caps: the help request's own (3 open at once).
  const k4c = await ask(S4, "progress", at("20:00"));
  const k4d = await ask(S4, "progress", at("20:20"));
  check(new Set([k4b, k4c, k4d]).size === 3, "each request after a miss is new");
  check((await code(ask(S4, "progress", at("20:40")))) === "too_many_open", "the help caps hold (too_many_open)");

  // --- The week -----------------------------------------------------------------------------------------
  const w = await week(at("23:00"));
  // S1 answered at 6 minutes; S3 missed then answered at 30; S3 again, and S4 four times, missed (one withdrawn).
  check(w.asked === 7 && w.answered === 2 && w.answered_late === 1 && w.missed === 5 && w.waiting === 0,
    "the week counts requests, answers, late answers and misses", w);
  check(Number(w.median_minutes) === 18, "the median minutes from asking to ไปเลย (6 and 30)", w.median_minutes);
  check((await week(at("19:00", "2099-01-01"))).asked === 0, "older than 7 days is not counted");
  const status1 = await call<Json>(bot, "shift_quest_admin_status", ADMIN);
  check(typeof status1.talk?.asked === "number", "the admin status carries the week", status1.talk);

  // --- The admin view and the hours ---------------------------------------------------------------------
  check((await code(call(bot, "shift_quest_admin_talk", R1, null, null))) === "not_authorized", "the admin view is admins'");
  const view = await call<Json>(bot, "shift_quest_admin_talk", ADMIN, null, null);
  check(view.enabled === true && view.from === "19:00" && view.to === "22:00" && view.wait_minutes === 15 && Array.isArray(view.recent),
    "the admin view reads the switch and the hours", { ...view, recent: view.recent?.length });
  const logged = (view.recent as Json[]).find((r) => r.student_user_id === S1);
  check(logged?.answered_by_user_id === R1 && logged.answered_at === epoch("19:36") && Number(logged.minutes) === 6 && logged.status === "answered",
    "the log says who answered and when", logged);
  for (const [from, to] of [["19:00", null], ["7:00", "9:00"], ["21:00", "20:00"], ["07:00", "09:00"], ["20:00", "23:30"]]) {
    check((await code(call(bot, "shift_quest_admin_talk", ADMIN, from, to))) === "bad_input", `hours ${from} to ${to} are refused`);
  }
  const moved = await call<Json>(bot, "shift_quest_admin_talk", ADMIN, "18:30", "21:30");
  check(moved.from === "18:30" && moved.to === "21:30", "the hours move", moved);
  check((await audits("settings_talk_hours")) === 1, "the hours are audited");
  check((await open(at("18:30"))) && !(await open(at("21:30"))), "the new hours apply");
  await call(bot, "shift_quest_admin_talk", ADMIN, "19:00", "22:00");

  // --- Erasure ------------------------------------------------------------------------------------------
  const before4 = await count("select count(*) from public.shift_quest_talk_requests where member_id = $1", [ids[S4]]);
  await db.query("delete from public.shift_quest_help_requests where member_id = $1", [ids[S4]]);
  check(before4 > 0 && (await count("select count(*) from public.shift_quest_talk_requests where member_id = $1", [ids[S4]])) === 0,
    "deleting the help requests (as erasure does) deletes their talk rows");

  // --- Switched off again ---------------------------------------------------------------------------------
  await call(bot, "shift_quest_admin_set", ADMIN, "talk", "off");
  check((await call(web, "shift_quest_talk_state", S1)) === null && (await code(ask(S1, "stuck", at("19:30")))) === "talk_off",
    "switched off again: no state, no asking");
  check((await call(bot, "shift_quest_talk_sweep")) >= 0, "the bot's sweep runs");

  await Promise.all([db.end(), bot.end(), web.end()]);
  console.log(`# talk: ${passes} passed, ${failures} failed`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
