/**
 * SHIFT High Island: P'Seed's encounter (20261130160000_shift_quest_encounter).
 *   * the prize pool: rarities on the catalog, P'Seed's 9 looks, never an evening guest's or a default;
 *     round and quest gifts never offer P'Seed's looks;
 *   * the grant: one per 30 minutes together, at most 2 a Bangkok day, once ever per (member, day, n),
 *     only island students on a team inside an active season, today or yesterday; staff never;
 *   * the open: atomic, never a look the team owns or waits on, the rarity fallbacks, a one-option gift
 *     sourced encounter:<day>:<k>, 'kept' (nothing lost) when the team owns everything, no duplicates
 *     over many opens and with two teammates at once;
 *   * the odds within tolerance over many rolls, and the one constant;
 *   * the island's read: own count, the team's chests, nobody else's; staff read none;
 *   * retention (180 days), an erased member, RLS and the grants.
 *
 *   supabase/tests/shift_quests/run-local.sh
 *
 * Needs a disposable database with the shift_quest migrations applied (the
 * runner makes one). Refuses anything else: it writes committed rows.
 * All identities are synthetic.
 */
import { Client } from "pg";

import { ENCOUNTER_ODDS } from "../../../lib/shift-island/encounter";
import { TREE_ITEMS } from "../../../lib/shift-island/tree-style";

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
const ADMIN = "996000000000000001";
const R1 = "996000000000000002"; // a reviewer
const S1 = "996000000000000011"; // S1 and S2 are a team
const S2 = "996000000000000012";
const S3 = "996000000000000013"; // no team
const S4 = "996000000000000014"; // another team, for the odds and the many opens
const PENDING = "996000000000000090";
const NOBODY = "996099999999999999";
const STUDENTS = [S1, S2, S3, S4];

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
    return message.startsWith("sq:") ? message.slice(3) : message;
  }
}

async function scalar<T = any>(c: Client, sql: string, args: unknown[] = []): Promise<T> {
  const { rows } = await c.query(sql, args);
  return rows[0] ? (Object.values(rows[0])[0] as T) : (undefined as T);
}

const keys = (o: Json | null | undefined) => (o ? Object.keys(o).sort().join(",") : String(o));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Equal odds whatever the key order (jsonb sorts its keys). */
const sameOdds = (a: Json, b: Record<string, number>) => Object.keys(b).every((k) => a?.[k] === b[k]) && Object.keys(a ?? {}).length === Object.keys(b).length;

async function main(): Promise<void> {
  const db = await connect(adminUrl!);
  const bot = await connect(botUrl!);
  const web = await connect(webUrl!);
  const web2 = await connect(webUrl!);

  const count = async (sql: string, args: unknown[] = []) => Number(await scalar(db, sql, args));
  const T = await scalar<string>(db, "select public.shift_quest__bkk_today()::text");
  const shift = (n: number, date = T) => {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const ids: Record<string, string> = {};
  const mid = async (discord: string) => {
    if (!ids[discord]) ids[discord] = await scalar<string>(db, "select id::text from public.shift_quest_members where discord_user_id = $1", [discord]);
    return ids[discord];
  };

  // --- Grants, row security --------------------------------------------------------------------------------
  const grants = async (sig: string): Promise<Json> => (await db.query(
    `select has_function_privilege('shift_quest_bot', p.oid, 'EXECUTE') as bot,
            has_function_privilege('shift_quest_web', p.oid, 'EXECUTE') as web,
            has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE') as api,
            has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role,
            coalesce(p.proconfig, '{}') @> array['search_path=public'] as pinned
     from pg_proc p where p.oid = $1::regprocedure`, [`public.${sig}`],
  )).rows[0];
  let g = await grants("shift_quest_encounter_grant()");
  check(g.bot && !g.web && !g.api && g.service_role && g.pinned, "the grant is the bot's only", g);
  g = await grants("shift_quest_encounter_open(text)");
  check(g.bot && g.web && !g.api && g.service_role && g.pinned, "the open is the bot's and the website's", g);
  g = await grants("shift_quest_encounters(text)");
  check(!g.bot && g.web && !g.api && g.service_role && g.pinned, "the read is the website's only", g);
  for (const sig of ["shift_quest__encounter_odds()", "shift_quest__encounter_block_seconds()", "shift_quest__encounter_daily_cap()",
    "shift_quest__encounter_rarity(double precision)", "shift_quest__encounter_pool(uuid)",
    "shift_quest__encounter_pick(uuid,double precision,double precision)", "shift_quest__encounter_grant(timestamp with time zone)",
    "shift_quest__encounter_waiting(uuid)", "shift_quest__encounter_open(uuid,double precision,double precision)"]) {
    g = await grants(sig);
    check(!g.bot && !g.web && !g.api && !g.service_role && g.pinned, `${sig}: a helper no login runs`, g);
  }
  const t = (await db.query(
    `select c.relrowsecurity as rls, has_table_privilege('shift_quest_bot', c.oid, 'SELECT') or has_table_privilege('shift_quest_web', c.oid, 'SELECT')
       or has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('authenticated', c.oid, 'SELECT') as open
     from pg_class c where c.oid = 'public.shift_quest_encounters'::regclass`)).rows[0];
  check(t.rls && !t.open, "shift_quest_encounters: row level security on, no login or Data API privilege", t);
  const cols = (await db.query(
    "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'shift_quest_encounters' order by ordinal_position",
  )).rows.map((r) => r.column_name).join(",");
  check(cols === "id,member_id,day,n,created_at,opened_at,project_id,item,rarity,gift_id",
    "an encounter row: who, which day and block, and what opening it gave; no channel, time in voice or co-worker", cols);

  // --- The prize pool and the odds ----------------------------------------------------------------------------
  const catalog: Json[] = (await db.query("select id, slot, is_default, guest, rarity from public.shift_quest_tree_items order by sort")).rows;
  check(same(catalog.map((r) => [r.id, r.rarity ?? null]), TREE_ITEMS.map((i) => [i.id, i.rarity ?? null])),
    "every look's rarity in SQL is its rarity in TREE_ITEMS", catalog.filter((r, k) => (r.rarity ?? null) !== (TREE_ITEMS[k]?.rarity ?? null)));
  const tier = (rarity: string) => catalog.filter((r) => r.rarity === rarity).length;
  check(tier("common") === 14 && tier("rare") === 9 && tier("very_rare") === 4, "the pool: 14 common, 9 rare, 4 very rare",
    { common: tier("common"), rare: tier("rare"), very_rare: tier("very_rare") });
  check(catalog.every((r) => !r.rarity || (!r.is_default && (r.guest === null || r.guest === "pseed"))),
    "never a default or an evening guest's look in the pool");
  check(catalog.filter((r) => r.guest === "pseed").length === 9 && catalog.filter((r) => r.guest === "pseed").every((r) => r.rarity && r.slot !== "shape"),
    "P'Seed brings 9 colour looks of its own, each with a rarity");
  const odds = await call<Json>(db, "shift_quest__encounter_odds");
  check(sameOdds(odds, ENCOUNTER_ODDS) && odds.common + odds.rare + odds.very_rare === 100,
    "the odds are one constant, equal to ENCOUNTER_ODDS, adding up to 100", odds);
  const rarityAt = (roll: number) => call<string>(db, "shift_quest__encounter_rarity", roll);
  check(await rarityAt(0) === "common" && await rarityAt(0.6999) === "common" && await rarityAt(0.7) === "rare"
    && await rarityAt(0.9499) === "rare" && await rarityAt(0.95) === "very_rare" && await rarityAt(0.9999) === "very_rare",
    "a roll lands on its rarity by the odds: [0, .70) common, [.70, .95) rare, [.95, 1) very rare");

  // --- Fixtures -----------------------------------------------------------------------------------------------
  await db.query("update public.shift_quest_settings set consent_required = false, reminders_enabled = false where id");
  await db.query("update public.shift_quest_settings set news_channel_id = '700000000000000001', coworking_channel_id = '700000000000000002' where id");
  await call(db, "shift_quest_bootstrap_admin", ADMIN, "Enc Admin");
  await call(bot, "shift_quest_admin_role", ADMIN, R1, "Enc Reviewer", "reviewer", true);
  for (const id of STUDENTS) await call(web, "shift_quest_start", id, `Enc ${id.slice(-2)}`, null);
  await db.query("insert into public.shift_quest_members (discord_user_id, display_name) values ($1, 'Enc Pending')", [PENDING]);
  await db.query("update public.shift_quest_members set onboarded_at = now() - interval '30 days' where discord_user_id = any($1)", [[...STUDENTS, ADMIN, R1]]);
  await db.query("delete from public.shift_quest_seasons");
  for (const id of [...STUDENTS, ADMIN, R1, PENDING]) await mid(id);
  const team = async (name: string, members: string[]) => {
    const project = await scalar<string>(db,
      "insert into public.shift_quest_projects (name, route, created_by) values ($1, 'software', $2) returning id::text", [name, members[0] ?? ids[ADMIN]]);
    for (const m of members) await db.query("insert into public.shift_quest_project_members (project_id, member_id, status) values ($1, $2, 'active')", [project, m]);
    await db.query("update public.shift_quest_members set current_project_id = $1 where id = any($2::uuid[])", [project, members]);
    return project;
  };
  const P1 = await team("Enc Team", [ids[S1], ids[S2]]);
  const P4 = await team("Enc Odds", [ids[S4]]);
  // The reviewer sits on the team too: staff still never earn one.
  await db.query("insert into public.shift_quest_project_members (project_id, member_id, status) values ($1, $2, 'active')", [P1, ids[R1]]);
  await db.query("update public.shift_quest_members set current_project_id = $1 where id = $2", [P1, ids[R1]]);
  const voice = async (who: string, day: string, seconds: number) => db.query(
    `insert into public.shift_quest_voice_days (member_id, day, seconds) values ($1, $2::date, $3)
     on conflict (member_id, day) do update set seconds = excluded.seconds`, [await mid(who), day, seconds]);
  const grant = (when: string) => call<Json>(db, "shift_quest__encounter_grant", when);
  const at = (hhmm: string, date = T) => `${date}T${hhmm}+07:00`;
  const waiting = async (who: string) => count("select count(*) from public.shift_quest_encounters where member_id = $1 and opened_at is null", [await mid(who)]);

  // --- The grant ----------------------------------------------------------------------------------------------
  await voice(S1, T, 3600);
  let got = await grant(at("20:00"));
  check(same(got.encounters, []) && await count("select count(*) from public.shift_quest_encounters") === 0, "no active season: no encounter", got);
  await db.query(
    "insert into public.shift_quest_seasons (name, starts_on, ends_on, demo_day, status) values ('Enc Season', $1::date - 3, $1::date + 3, $1::date + 3, 'active')", [T]);
  await voice(S1, T, 1799);
  await voice(S2, T, 1800);
  await voice(S3, T, 7200); // no team
  await voice(S4, T, 9000); // 2.5 hours: still 2
  await voice(R1, T, 7200); // staff (a row the tracker would never write)
  await voice(S2, shift(-1), 3600); // yesterday: 2 more
  await voice(S1, shift(-2), 3600); // two days ago: too old
  got = await grant(at("20:00"));
  const pairs = (got.encounters as Json[]).map((e) => `${e.user.slice(-2)}:${e.day === T ? "T" : e.day === shift(-1) ? "Y" : e.day}:${e.n}`).sort();
  check(same(pairs, ["12:T:1", "12:Y:1", "12:Y:2", "14:T:1", "14:T:2"]),
    "30 minutes is one; 2 a day at most; yesterday counts; 29:59, no team, staff and two days ago do not", pairs);
  check(keys(got.encounters[0]) === "day,id,n,user" && got.news_channel_id === "700000000000000001" && got.coworking_channel_id === "700000000000000002",
    "the bot gets each encounter's id, Discord id, day and block, and the fallback channels", got);
  got = await grant(at("20:02"));
  check(same(got.encounters, []), "the same grant again creates nothing (never a second ping)", got);
  await voice(S1, T, 1800);
  got = await grant(at("20:05"));
  check(got.encounters.length === 1 && got.encounters[0].user === S1 && got.encounters[0].n === 1, "S1 reaches 30 minutes: only S1's new one", got);
  check(await count("select count(*) from public.shift_quest_encounters where member_id = $1", [ids[R1]]) === 0, "staff never earn one");

  // --- The open -----------------------------------------------------------------------------------------------
  const open = (who: string, roll: number, pick: number) => call<Json>(db, "shift_quest__encounter_open", ids[who] ?? who, roll, pick);
  const owned = async (project: string) => (await scalar<string[] | null>(db, "select owned from public.shift_quest_tree_style where project_id = $1", [project])) ?? [];
  const itemRarity = (id: string) => catalog.find((r) => r.id === id)?.rarity;
  let res = await call<Json>(web, "shift_quest_encounter_open", S2);
  check(res.state === "opened" && res.gift?.options?.length === 1 && res.gift.options[0] === res.item && itemRarity(res.item) === res.rarity && res.left === 2,
    "the website opens S2's oldest: one look, its rarity, a one-option gift, 2 still waiting", res);
  const firstSource = await scalar<string>(db, "select source from public.shift_quest_tree_gifts where id = $1", [res.gift.id]);
  check(firstSource === `encounter:${shift(-1)}:1`, "the oldest is yesterday's; the gift's source is encounter:<day>:<k>", firstSource);
  const row = (await db.query("select * from public.shift_quest_encounters where gift_id = $1", [res.gift.id])).rows[0];
  check(row && row.opened_at && row.project_id === P1 && row.item === res.item && row.rarity === res.rarity, "the encounter records the team, the look and the rarity", row);
  const res2 = await call<Json>(bot, "shift_quest_encounter_open", S2);
  check(res2.state === "opened" && res2.item !== res.item, "the bot opens the next: never the look a waiting gift already offers", [res.item, res2.item]);
  check(await scalar<string>(db, "select source from public.shift_quest_tree_gifts where id = $1", [res2.gift.id]) === `encounter:${shift(-1)}:2`,
    "the team's second encounter gift from that day is :2");
  const res3 = await open(S1, 0.5, 0.5);
  check(res3.state === "opened" && ![res.item, res2.item].includes(res3.item), "a teammate's open never repeats a look the team waits on", res3);
  check(await scalar<string>(db, "select source from public.shift_quest_tree_gifts where id = $1", [res3.gift.id]) === `encounter:${T}:1`, "today's first on the team is encounter:<today>:1");
  check((await open(S1, 0.5, 0.5)).state === "none", "nothing more waits for S1: none");
  check((await call<Json>(web, "shift_quest_encounter_open", R1)).state === "staff", "staff: never an encounter");
  check(await code(call(web, "shift_quest_encounter_open", NOBODY)) === "not_started", "an unknown caller is not_started");
  check(await code(call(web, "shift_quest_encounter_open", PENDING)) === "not_started", "a caller who has not finished /start is not_started");

  // The pick puts it on the tree.
  const picked = await call<Json>(web, "shift_quest_tree_pick", S1, res3.gift.id, res3.item);
  check(picked.owned.includes(res3.item), "the existing pick puts the encounter's look on the team's tree", picked.owned);

  // --- The pick's rarity fallbacks (fixed rolls) --------------------------------------------------------------
  const pick = (project: string, roll: number, p: number) => call<Json>(db, "shift_quest__encounter_pick", project, roll, p);
  const P9 = await team("Enc Fallback", [ids[S3]]);
  const own = (project: string, items: string[]) => db.query(
    `insert into public.shift_quest_tree_style (project_id, owned) values ($1, $2)
     on conflict (project_id) do update set owned = excluded.owned`, [project, items]);
  const tierItems = (rarity: string) => catalog.filter((r) => r.rarity === rarity).map((r) => r.id);
  check((await pick(P9, 0.1, 0)).rarity === "common" && (await pick(P9, 0.8, 0)).rarity === "rare" && (await pick(P9, 0.97, 0)).rarity === "very_rare",
    "a full pool gives the rolled rarity");
  check((await pick(P9, 0.1, 0)).item === tierItems("common")[0] && (await pick(P9, 0.1, 0.9999)).item === tierItems("common").at(-1),
    "within a rarity, the second roll picks across its looks in catalog order");
  await own(P9, tierItems("very_rare"));
  check((await pick(P9, 0.97, 0)).rarity === "rare", "very rare all owned: the roll falls to rare");
  await own(P9, [...tierItems("very_rare"), ...tierItems("rare")]);
  check((await pick(P9, 0.97, 0)).rarity === "common" && (await pick(P9, 0.8, 0)).rarity === "common", "rare too: common");
  await own(P9, tierItems("common"));
  check((await pick(P9, 0.1, 0)).rarity === "rare", "common all owned: the roll goes up to rare");
  await own(P9, [...tierItems("common"), ...tierItems("rare")]);
  check((await pick(P9, 0.1, 0)).rarity === "very_rare", "common and rare owned: very rare");
  await own(P9, catalog.filter((r) => r.rarity).map((r) => r.id));
  check(await pick(P9, 0.1, 0) === null, "everything owned: no pick");

  // --- Kept: nothing is lost ----------------------------------------------------------------------------------
  await db.query("insert into public.shift_quest_encounters (member_id, day, n) values ($1, $2::date, 1)", [ids[S3], T]);
  const kept = await call<Json>(web, "shift_quest_encounter_open", S3);
  check(kept.state === "kept" && kept.left === 1 && await waiting(S3) === 1, "the team owns every look: kept, and the encounter keeps waiting", kept);
  const read3 = await call<Json>(web, "shift_quest_encounters", S3);
  check(read3.kept === true && read3.mine === 1 && same(read3.chests, []), "the island reads kept: P'Seed keeps it for next time", read3);
  await db.query("update public.shift_quest_members set current_project_id = null where id = $1", [ids[S3]]);
  check((await call<Json>(web, "shift_quest_encounter_open", S3)).state === "noplot", "no team: noplot, still waiting");

  // --- No duplicates over many opens, and two teammates at once ------------------------------------------------
  const poolSize = catalog.filter((r) => r.rarity).length;
  for (let k = 0; k < poolSize + 5; k++) {
    await db.query("insert into public.shift_quest_encounters (member_id, day, n) values ($1, $2::date - $3::integer, 1) on conflict do nothing", [ids[S4], T, k + 2]);
  }
  const items: string[] = [];
  let state = "opened";
  for (let k = 0; k < poolSize + 5 && state === "opened"; k++) {
    const r = await call<Json>(web, "shift_quest_encounter_open", S4);
    state = r.state;
    if (r.state === "opened") items.push(r.item);
  }
  check(items.length === poolSize && new Set(items).size === poolSize && state === "kept",
    `${poolSize} opens on one team give all ${poolSize} looks once each, then kept`, { opened: items.length, distinct: new Set(items).size, state });

  // Two teammates at once: S1 and S2 each get 6 encounters, opened in parallel.
  await db.query("delete from public.shift_quest_tree_gifts where project_id = $1 and picked is null", [P1]);
  for (const who of [S1, S2]) {
    for (let k = 0; k < 6; k++) {
      await db.query("insert into public.shift_quest_encounters (member_id, day, n) values ($1, $2::date - $3::integer, 1) on conflict do nothing", [ids[who], T, 20 + k]);
    }
  }
  const both: Json[] = [];
  for (let k = 0; k < 6; k++) {
    both.push(...(await Promise.all([call<Json>(web, "shift_quest_encounter_open", S1), call<Json>(web2, "shift_quest_encounter_open", S2)])));
  }
  const parallel = both.filter((r) => r.state === "opened").map((r) => r.item);
  const ownedNow = await owned(P1);
  check(parallel.length === 12 && new Set(parallel).size === 12 && parallel.every((i) => !ownedNow.includes(i)),
    "teammates opening at the same moment never get the same look, nor one the team owns", parallel);

  // --- The odds within tolerance ---------------------------------------------------------------------------
  const P8 = await team("Enc Odds Fresh", []);
  await db.query("select setseed(0.42)");
  const dist: Json[] = (await db.query(
    `select public.shift_quest__encounter_pick($1::uuid, random(), random()) ->> 'rarity' as rarity, count(*)::integer as n
     from generate_series(1, 20000) group by 1`, [P8])).rows;
  const share = (r: string) => (dist.find((d) => d.rarity === r)?.n ?? 0) / 200;
  check(Math.abs(share("common") - 70) < 1.5 && Math.abs(share("rare") - 25) < 1.5 && Math.abs(share("very_rare") - 5) < 0.8,
    "20,000 rolls on a fresh team land within tolerance of 70 / 25 / 5", { common: share("common"), rare: share("rare"), very_rare: share("very_rare") });
  const perItem: Json[] = (await db.query(
    `select x ->> 'item' as item, count(*)::integer as n from (
       select public.shift_quest__encounter_pick($1::uuid, 0.1, random()) as x from generate_series(1, 7000)) s group by 1`, [P8])).rows;
  const commons = tierItems("common").length;
  check(perItem.length === commons && perItem.every((p) => Math.abs(p.n / 7000 - 1 / commons) < 0.02),
    "within a rarity every look is equally likely", perItem);

  // --- The island's read -------------------------------------------------------------------------------------
  await db.query("delete from public.shift_quest_tree_gifts where project_id = $1 and picked is null", [P1]);
  await db.query("insert into public.shift_quest_encounters (member_id, day, n) values ($1, $2::date, 2) on conflict do nothing", [ids[S1], T]);
  const rS2 = await open(S2, 0.97, 0); // very rare
  const read = await call<Json>(web, "shift_quest_encounters", S1);
  check(keys(read) === "chests,kept,mine,odds" && sameOdds(read.odds, ENCOUNTER_ODDS) && read.mine === 1 && read.kept === false,
    "the read: the odds, the caller's own waiting count, kept", read);
  check(same(read.chests, [{ gift: rS2.gift.id, item: rS2.item, rarity: "very_rare" }]),
    "the team's chest shows for a teammate who did not open it: the gift, the look, the rarity; never who", read.chests);
  const other = await call<Json>(web, "shift_quest_encounters", S4);
  check(other.chests.every((c: Json) => c.gift !== rS2.gift.id), "another team never sees it");
  check(!JSON.stringify(read).includes("996000") && !JSON.stringify(read).includes("Enc "), "no Discord id or name in the read");
  const staffRead = await call<Json>(web, "shift_quest_encounters", R1);
  check(staffRead.mine === 0 && same(staffRead.chests, []), "staff read none", staffRead);
  await call<Json>(web, "shift_quest_tree_pick", S1, rS2.gift.id, rS2.item);
  check(same((await call<Json>(web, "shift_quest_encounters", S2)).chests, []), "once picked, the chest is gone");

  // --- Round and quest gifts never offer P'Seed's looks ---------------------------------------------------------
  const P7 = await team("Enc Gifts", []);
  const offered = new Set<string>();
  for (let k = 0; k < 12; k++) {
    const gift = await call<Json | null>(db, "shift_quest__gift_create", P7, ids[S4], `test:${k}`);
    for (const o of gift?.options ?? []) offered.add(o);
    if (gift) await db.query("update public.shift_quest_tree_gifts set picked = options[1], picked_at = now() where id = $1", [gift.id]);
    if (gift) await own(P7, [...(await owned(P7)), gift.options[0]]);
  }
  check(offered.size > 0 && [...offered].every((o) => catalog.find((r) => r.id === o)?.guest == null),
    "round and quest gifts never offer P'Seed's (or a guest's) looks", [...offered]);

  // --- Retention and erasure -----------------------------------------------------------------------------------
  await db.query("insert into public.shift_quest_encounters (member_id, day, n) values ($1, $2::date - 200, 1)", [ids[S4], T]);
  await grant(at("21:00"));
  check(await count("select count(*) from public.shift_quest_encounters where day < $1::date - 180", [T]) === 0, "encounters older than 180 days are deleted");
  await db.query("update public.shift_quest_members set discord_user_id = null, display_name = null, erased_at = now() where id = $1", [ids[S2]]);
  await voice(S2, shift(1), 3600);
  got = await grant(at("00:05", shift(1)));
  check((got.encounters as Json[]).every((e) => e.user !== S2) && await count("select count(*) from public.shift_quest_encounters where member_id = $1 and day = $2::date", [ids[S2], shift(1)]) === 0,
    "an erased member never earns one");

  await db.end();
  await bot.end();
  await web.end();
  await web2.end();
  console.log(`# ${passes} passed, ${failures} failed`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
