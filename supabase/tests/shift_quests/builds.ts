/**
 * SHIFT High Island: build what you want on your plot (20261130110000_shift_quest_plot_builds).
 *   * the grants: three website-only entry points, security definer, pinned
 *     search_path; helpers and the table are nobody's;
 *   * what is earned: one piece per distinct Bangkok day of the active season
 *     with a daily line (a note whose learned text has 10+ characters); short
 *     notes, a second line the same day and lines before the season never count;
 *   * placing: the lowest free spot, a repeat raises the level in its own spot,
 *     no more than earned, no more than the piece's highest level, six spots,
 *     only catalog pieces, only inside a season, only with a project (a
 *     hackathon player without one reads the island and is refused politely);
 *   * undo: the member's own last placement, the same day, while nobody built
 *     on top of it;
 *   * who sees what: the team always, others only on a fully consented plot,
 *     never an archived plot; never a member id or name in an answer.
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
const A = "930000000000000001"; // project one, with B
const B = "930000000000000002"; // A's teammate
const C = "930000000000000003"; // project two, fills the plot
const E = "930000000000000005"; // no project (a hackathon player)
const PENDING = "930000000000000008"; // known, has not finished /start, holds no role
const NOBODY = "939999999999999999";
const NAMES: Record<string, string> = { [A]: "Build Aye", [B]: "Build Bee", [C]: "Build Cee", [E]: "Build Eee" };
const ENTRY = ["shift_quest_builds(text)", "shift_quest_build_place(text,text)", "shift_quest_build_undo(text)"];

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

const brief = (pieces: Json[]) => pieces.map((p) => `${p.spot}:${p.piece}${p.level}`).join(" ");

async function main(): Promise<void> {
  const db = await connect(adminUrl!); // superuser: fixtures and inspection only
  const bot = await connect(botUrl!); // shift_quest_bot: onboarding and invites, as Discord does them
  const web = await connect(webUrl!); // shift_quest_web: every builds call, as the website makes it

  const state = (who: string) => call<Json>(web, "shift_quest_builds", who);
  const place = (who: string, piece: string) => call<Json>(web, "shift_quest_build_place", who, piece);
  const undo = (who: string) => call<Json>(web, "shift_quest_build_undo", who);
  const memberId = (who: string) => scalar<string>(db, "select id from public.shift_quest_members where discord_user_id = $1", [who]);
  const T: string = await scalar(db, "select public.shift_quest__bkk_today()::text");
  /** A daily line for `who`, written at noon Bangkok `daysAgo` days back. */
  const line = async (who: string, daysAgo: number, learned = "ลองให้เพื่อนใช้จริงแล้ว") =>
    db.query(
      `insert into public.shift_quest_progress (member_id, kind, changed, learned, created_at)
       values ($1, 'note', 'ทำต่อ', $2, (($3::date - $4::int)::timestamp + interval '12 hours') at time zone 'Asia/Bangkok')`,
      [await memberId(who), learned, T, daysAgo],
    );

  // --- Grants ----------------------------------------------------------------------------------------
  for (const sig of ENTRY) {
    const g: Json = (await db.query(
      `select has_function_privilege('shift_quest_bot', $1::regprocedure, 'EXECUTE') as bot,
              has_function_privilege('shift_quest_web', $1::regprocedure, 'EXECUTE') as web,
              has_function_privilege('anon', $1::regprocedure, 'EXECUTE') as anon,
              has_function_privilege('authenticated', $1::regprocedure, 'EXECUTE') as authenticated,
              p.prosecdef as definer,
              coalesce(p.proconfig, '{}') @> array['search_path=public'] as pinned
       from pg_proc p where p.oid = $1::regprocedure`,
      [`public.${sig}`],
    )).rows[0];
    check(g.web && !g.bot && !g.anon && !g.authenticated && g.definer && g.pinned,
      `${sig}: security definer, pinned search_path, the website's only`, g);
  }
  check((await sqlstate(call(bot, "shift_quest_builds", A))) === "42501", "the bot cannot read builds (42501)");
  check((await sqlstate(web.query("select * from public.shift_quest_plot_builds"))) === "42501",
    "the website cannot read the table itself (42501)");
  check((await sqlstate(web.query("select public.shift_quest__build_line_days(null, null, null)"))) === "42501",
    "nor the line-days helper (42501)");
  check(await scalar<boolean>(db, "select relrowsecurity from pg_class where relname = 'shift_quest_plot_builds'"),
    "row level security is on");

  // --- Who may call ----------------------------------------------------------------------------------
  check(await code(state(NOBODY)) === "not_started", "an unknown caller is not_started");
  check(await code(place(NOBODY, "flowers")) === "not_started", "an unknown caller cannot place");
  check(await code(undo(NOBODY)) === "not_started", "an unknown caller cannot undo");
  await db.query("insert into public.shift_quest_members (discord_user_id, display_name) values ($1, 'Build Pending')", [PENDING]);
  check(await code(state(PENDING)) === "not_started", "a member who has not finished /start is not_started");

  // --- Fixtures --------------------------------------------------------------------------------------
  await db.query("update public.shift_quest_settings set consent_required = false where id");
  for (const id of [A, B, C, E]) await call(bot, "shift_quest_start", id, NAMES[id], false);
  await db.query("update public.shift_quest_seasons set status = 'closed' where status = 'active'");
  await db.query(
    "insert into public.shift_quest_seasons (name, starts_on, ends_on, demo_day, status) values ('Build Season', $1::date - 10, $1::date + 7, $1::date + 7, 'active')",
    [T],
  );
  const p1: string = await call(web, "shift_quest_project_create", A, "Build One", "software", null);
  await call(bot, "shift_quest_project_invite", A, p1, B);
  await call(web, "shift_quest_project_respond", B, p1, true);
  const p2: string = await call(web, "shift_quest_project_create", C, "Build Two", "creative", null);
  const slot1: number = await scalar(db, "select slot from public.shift_quest_plots where project_id = $1", [p1]);
  const slot2: number = await scalar(db, "select slot from public.shift_quest_plots where project_id = $1", [p2]);

  // --- No project: a hackathon player --------------------------------------------------------------
  const e = await state(E);
  check(e.project === false && e.open === false && e.earned === 0 && e.pieces.length === 0 && e.undo === null,
    "no project: project false, closed, no pieces, no undo", e);
  check(Object.keys(e).sort().join(",") === "earned,island,open,pieces,placed,project,spots,undo" && e.spots === 6,
    "the answer has exactly the documented keys and six spots", e);
  check(await code(place(E, "flowers")) === "no_project", "no project: placing is no_project");
  check(await code(undo(E)) === "no_project", "no project: undo is no_project");

  // --- What is earned --------------------------------------------------------------------------------
  const a0 = await state(A);
  check(a0.open === true && a0.project === true && a0.earned === 0 && a0.placed === 0, "a new student: open, 0 earned", a0);
  check(await code(place(A, "flowers")) === "no_pieces", "nothing earned: no_pieces");
  await line(A, 0);
  await line(A, 0, "เขียนอีกบรรทัดวันเดียวกัน");
  await line(A, 3);
  await line(A, 4, "สั้นไป"); // under 10 characters
  await line(A, 20); // before the season
  await line(B, 1);
  check((await state(A)).earned === 2, "two days with a line: 2 (same day once, short and pre-season lines never)");
  check((await state(B)).earned === 1, "each member earns their own");

  // --- Placing ---------------------------------------------------------------------------------------
  const audits = () => scalar<number>(db, "select count(*)::int from public.shift_quest_audit where action like 'build_%'");
  let a = await place(A, "flowers");
  check(brief(a.pieces) === "1:flowers1" && a.placed === 1, "a first piece takes spot 1 at level 1", a.pieces);
  check(a.undo?.piece === "flowers" && a.undo?.level === 1, "and is undoable", a.undo);
  a = await place(A, "flowers");
  check(brief(a.pieces) === "1:flowers2" && a.placed === 2, "the same piece again raises it in its own spot", a.pieces);
  check(await code(place(A, "garden")) === "no_pieces", "placed = earned: no_pieces");
  check(await audits() === 2, "each placement is audited");
  check(await code(place(A, "castle")) === "bad_input", "not a catalog piece: bad_input");

  // --- Undo ------------------------------------------------------------------------------------------
  a = await undo(A);
  check(brief(a.pieces) === "1:flowers1" && a.placed === 1, "undo takes back the last level", a.pieces);
  check(a.undo?.level === 1, "the placement before it, also today, is next", a.undo);

  // A teammate builds on the same plot with their own piece.
  let b = await place(B, "garden");
  check(brief(b.pieces) === "1:flowers1 2:garden1", "a teammate's new piece takes the next free spot", b.pieces);
  check(b.earned === 1 && b.placed === 1, "and counts against the teammate's own pieces", b);
  check((await state(A)).undo?.piece === "flowers", "A can still undo A's flowers");
  await line(B, 2);
  b = await place(B, "flowers");
  check(brief(b.pieces) === "1:flowers2 2:garden1", "a teammate can raise A's piece", b.pieces);
  check((await state(A)).undo === null, "once someone built on top of it, A's undo is gone");
  check(await code(undo(A)) === "nothing_to_undo", "undo then refuses: nothing_to_undo");
  b = await undo(B);
  check(brief(b.pieces) === "1:flowers1 2:garden1", "B undoes B's own raise", b.pieces);

  // Yesterday's placement cannot be undone.
  await db.query("update public.shift_quest_plot_builds set placed_at = placed_at - interval '1 day' where project_id = $1", [p1]);
  check((await state(A)).undo === null && (await code(undo(A))) === "nothing_to_undo", "a placement from yesterday is kept");

  // --- Highest level, six spots ----------------------------------------------------------------------
  for (let d = 0; d < 9; d++) await line(C, d);
  let c = await place(C, "well");
  check(brief(c.pieces) === "1:well1", "C's plot starts at spot 1 too", c.pieces);
  check(await code(place(C, "well")) === "piece_maxed", "a one-level piece placed again: piece_maxed");
  for (const piece of ["flowers", "garden", "hut", "workbench", "bench"]) c = await place(C, piece);
  check(brief(c.pieces) === "1:well1 2:flowers1 3:garden1 4:hut1 5:workbench1 6:bench1", "six pieces fill spots 1 to 6 in order", c.pieces);
  check(await code(place(C, "lamp")) === "plot_full", "a seventh new piece: plot_full");
  c = await place(C, "hut");
  check(brief(c.pieces).includes("4:hut2"), "a full plot still takes upgrades", c.pieces);
  c = await place(C, "hut");
  check(await code(place(C, "hut")) === "piece_maxed", "hut stops at level 3");
  check(c.placed <= c.earned, "placed never passes earned", c);

  // --- Who sees what ---------------------------------------------------------------------------------
  const slots = (s: Json) => s.island.map((x: Json) => x.slot).join(",");
  // Names show by default (20261114110000); a team that hid its plot is the case to prove.
  await db.query("update public.shift_quest_project_members set show_name = false");
  check(slots(await state(A)) === String(slot1), "A sees A's own plot, not C's unconsented one");
  check(slots(await state(E)) === "", "a student without a project sees no unconsented plot");
  await db.query("update public.shift_quest_project_members set show_name = true where project_id = $1", [p2]);
  check(slots(await state(A)) === [slot1, slot2].sort((x, y) => x - y).join(","), "once C's whole team agreed, A sees C's pieces");
  check(slots(await state(E)) === String(slot2), "and so does a player with no project");
  const seen = (await state(E)).island[0];
  check(brief(seen.pieces) === brief(c.pieces), "with the same pieces as C's own view", seen);

  const out = JSON.stringify(await state(A));
  const ids = await Promise.all([A, B, C].map(memberId));
  const leaks = [...Object.values(NAMES), A, B, C, ...ids, p1, p2, "Build One", "Build Two"].filter((s) => out.includes(s));
  check(leaks.length === 0, "no Discord id, member id, name or project in an answer", leaks);

  // --- Closed season, archived plot ------------------------------------------------------------------
  await db.query("update public.shift_quest_seasons set ends_on = $1::date - 1, demo_day = $1::date - 1 where name = 'Build Season'", [T]);
  const closed = await state(C);
  check(closed.open === false && closed.pieces.length === 6, "after the season: closed, every piece still there", closed);
  check(await code(place(C, "flowers")) === "build_closed", "placing after the season: build_closed");
  await db.query("update public.shift_quest_seasons set status = 'closed' where name = 'Build Season'");
  const none = await state(C);
  check(none.open === false && none.earned === 0 && none.pieces.length === 6, "no active season: 0 earned, pieces kept", none);
  await db.query("update public.shift_quest_projects set archived_at = now() where id = $1", [p2]);
  check(slots(await state(A)) === String(slot1), "an archived plot is not drawn");
  check(await code(place(C, "flowers")) === "no_project", "an archived project cannot be built on");

  await Promise.all([db.end(), bot.end(), web.end()]);
  console.log(`# ${passes} passed, ${failures} failed`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
