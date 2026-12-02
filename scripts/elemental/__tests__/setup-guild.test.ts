/**
 * @jest-environment node
 *
 * scripts/elemental/setup-guild.ts against a fake Discord server: dry run by
 * default, refuses the SHIFT server, creates only what is missing, is a no-op
 * the second time, never lets anyone but staff into the private channels, and
 * prints the ids seed.json needs. Fixture ids only.
 */
import fs from "node:fs";
import path from "node:path";

import { PermissionFlagsBits as P } from "discord.js";

import {
  BOT_ALLOW,
  EVERYONE_DENY,
  MEMBER_ALLOW,
  VOICE_BOT_ALLOW,
  VOICE_EVERYONE_DENY,
  VOICE_MEMBER_ALLOW,
  VOICE_NEEDS,
  VOICE_STAFF_ALLOW,
  VOICE_STAFF_DENY,
} from "../../../bot/src/elemental/channels";
import { EL_VISIBLE_PERMISSION } from "../../../bot/src/elemental/registry";
import {
  BOT_PERMISSION_INTEGER,
  CHANNEL_KEYS,
  MENTOR_CATEGORY,
  MENTOR_ROOMS,
  QUESTION_TAGS,
  ROLE_KEYS,
  SETUP_CHANNEL_KEYS,
  categoryName,
  categoryOverwrites,
  channelOverwrites,
  mentorRoomOverwrites,
  parseArgs,
  run,
  type ChannelInfo,
  type Rest,
  type RoleInfo,
  type SetupDeps,
} from "../setup-guild";

const GUILD = "810000000000000001";
const OTHER = "810000000000000002";
/** ELEMENTAL_GUILD_IDS with GUILD as the rehearsal server, OTHER as the real one. */
const AS_REHEARSAL = `elemental-dryrun:${GUILD},elemental-2026:${OTHER}`;
/** ELEMENTAL_GUILD_IDS with GUILD as the real server. */
const AS_REAL = `elemental-2026:${GUILD},elemental-dryrun:${OTHER}`;
const SHIFT = "810000000000000099";
const BOT = "820000000000000001";
const BOT_ROLE = "830000000000000001";
const WEB_PAID = "830000000000000002";
const TOKEN = "fixture-token-value";

const BOT_PERMS = BigInt(BOT_PERMISSION_INTEGER);

/** An in-memory Discord server with just enough of the REST API. */
function fakeServer(opts: { paid?: boolean; botPerms?: bigint; botPosition?: number } = {}) {
  let seq = 100;
  const nextId = () => `84000000000000${String(seq++).padStart(4, "0")}`;
  const roles: RoleInfo[] = [
    { id: GUILD, name: "@everyone", position: 0, permissions: String(P.ViewChannel | P.SendMessages) },
    { id: BOT_ROLE, name: "PassionSeed", position: opts.botPosition ?? 10, permissions: String(opts.botPerms ?? BOT_PERMS), managed: true },
  ];
  if (opts.paid) roles.push({ id: WEB_PAID, name: "Elemental 2026", position: 2, permissions: "0" });
  const channels: ChannelInfo[] = [];
  const writes: { method: string; route: string; body: unknown }[] = [];

  const rest: Rest = {
    async get(route) {
      if (route === "/users/@me") return { id: BOT };
      if (route === `/guilds/${GUILD}/members/${BOT}`) return { roles: [BOT_ROLE] };
      if (route === `/guilds/${GUILD}/roles`) return roles.map((r) => ({ ...r }));
      if (route === `/guilds/${GUILD}/channels`) return channels.map((c) => ({ ...c, permission_overwrites: [...(c.permission_overwrites ?? [])] }));
      throw Object.assign(new Error("Unknown Guild"), { status: 404, code: 10004 });
    },
    async post(route, { body }) {
      writes.push({ method: "POST", route, body });
      const b = body as Record<string, unknown>;
      if (route === `/guilds/${GUILD}/roles`) {
        const role = { id: nextId(), name: String(b.name), position: 1, permissions: String(b.permissions ?? "0") };
        roles.push(role);
        return role;
      }
      if (route === `/guilds/${GUILD}/channels`) {
        const ch: ChannelInfo = {
          id: nextId(),
          name: String(b.name),
          type: Number(b.type),
          parent_id: (b.parent_id as string | undefined) ?? null,
          permission_overwrites: (b.permission_overwrites as ChannelInfo["permission_overwrites"]) ?? [],
          ...(b.available_tags ? { available_tags: (b.available_tags as { name: string }[]).map((t) => ({ id: nextId(), name: t.name })) } : {}),
        };
        channels.push(ch);
        return ch;
      }
      throw new Error(`unexpected POST ${route}`);
    },
    async put(route, { body }) {
      writes.push({ method: "PUT", route, body });
      const [, , channelId, , id] = route.split("/");
      const ch = channels.find((c) => c.id === channelId)!;
      const b = body as { type: number; allow: string; deny: string };
      ch.permission_overwrites = [...(ch.permission_overwrites ?? []).filter((o) => o.id !== id), { id, type: b.type, allow: b.allow, deny: b.deny }];
      return null;
    },
    async patch(route, { body }) {
      writes.push({ method: "PATCH", route, body });
      const id = route.split("/").pop();
      if (route.startsWith("/channels/")) {
        const ch = channels.find((c) => c.id === id)!;
        ch.available_tags = (body as { available_tags: { id?: string; name: string }[] }).available_tags.map((t) => ({ id: t.id ?? nextId(), name: t.name }));
        return ch;
      }
      const role = roles.find((r) => r.id === id)!;
      role.permissions = String((body as { permissions: string }).permissions);
      return role;
    },
  };
  return { rest, roles, channels, writes };
}

function deps(rest: Rest, env: Record<string, string | undefined> = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const tokens: string[] = [];
  const d: SetupDeps = {
    env: { DISCORD_SHIFT_GUILD_ID: SHIFT, DISCORD_BOT_TOKEN: TOKEN, ELEMENTAL_GUILD_IDS: AS_REHEARSAL, ...env },
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    rest: (t) => {
      tokens.push(t);
      return rest;
    },
  };
  return { d, out, err, tokens, all: () => [...out, ...err].join("\n") };
}

/** The seed.json fragment the script printed (the last JSON block). */
function fragment(out: string[]): {
  role_ids: Record<string, string>;
  channel_ids: Record<string, string> & { mentor_rooms: string[] };
  element_category_ids: Record<string, string[]>;
} {
  const start = out.lastIndexOf("{");
  return JSON.parse(out.slice(start).join("\n"));
}

const overwrite = (ch: ChannelInfo, id: string) => ch.permission_overwrites?.find((o) => o.id === id);
const sees = (ch: ChannelInfo, id: string) => (BigInt(overwrite(ch, id)?.allow ?? "0") & P.ViewChannel) === P.ViewChannel;

describe("setup-guild.ts", () => {
  it("refuses the SHIFT server, and refuses to run without knowing which that is", async () => {
    const s = fakeServer();
    const shift = deps(s.rest);
    expect(await run(["--guild", SHIFT, "--edition", "elemental-dryrun", "--apply"], shift.d)).toBe(1);
    expect(shift.all()).toMatch(/Refused: that is the SHIFT server/);
    const unknown = deps(s.rest, { DISCORD_SHIFT_GUILD_ID: undefined });
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], unknown.d)).toBe(1);
    expect(unknown.all()).toMatch(/DISCORD_SHIFT_GUILD_ID is not set/);
    expect(shift.tokens).toEqual([]);
    expect(unknown.tokens).toEqual([]);
    expect(s.writes).toEqual([]);
  });

  it("refuses a --guild that is not in ELEMENTAL_GUILD_IDS, a missing list, and a list holding the SHIFT server", async () => {
    const s = fakeServer();
    const cases: [Record<string, string | undefined>, RegExp][] = [
      [{ ELEMENTAL_GUILD_IDS: undefined }, /ELEMENTAL_GUILD_IDS is not set/],
      [{ ELEMENTAL_GUILD_IDS: " , " }, /ELEMENTAL_GUILD_IDS is not set/],
      [{ ELEMENTAL_GUILD_IDS: `elemental-dryrun:${OTHER}` }, /--guild is not in ELEMENTAL_GUILD_IDS/],
      [{ ELEMENTAL_GUILD_IDS: `elemental-dryrun:${GUILD},${SHIFT}` }, /ELEMENTAL_GUILD_IDS includes the SHIFT server/],
      [{ ELEMENTAL_GUILD_IDS: `elemental-dryrun:${GUILD},elemental-2026:${SHIFT}` }, /ELEMENTAL_GUILD_IDS includes the SHIFT server/],
    ];
    for (const [env, message] of cases) {
      const r = deps(s.rest, env);
      expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], r.d)).toBe(1);
      expect(r.all()).toMatch(message);
      // Refused before the token is used or the server is read.
      expect(r.tokens).toEqual([]);
    }
    expect(s.writes).toEqual([]);
  });

  it("--edition is required, and --guild must be bound to that edition: a rehearsal setup never reaches the live server", async () => {
    const s = fakeServer({ paid: true });
    // No --edition: a usage error before anything is read.
    const missing = deps(s.rest, { ELEMENTAL_GUILD_IDS: AS_REAL });
    expect(await run(["--guild", GUILD, "--apply"], missing.d)).toBe(2);
    expect(missing.all()).toMatch(/--edition is required/);

    const cases: [Record<string, string | undefined>, string[], RegExp][] = [
      // The live server (bound to elemental-2026) asked to be set up as the rehearsal.
      [{ ELEMENTAL_GUILD_IDS: AS_REAL }, ["--edition", "elemental-dryrun"], /--guild is bound to elemental-2026 in ELEMENTAL_GUILD_IDS, not to --edition elemental-dryrun/],
      // The rehearsal server asked to be set up as the live event.
      [{ ELEMENTAL_GUILD_IDS: AS_REHEARSAL }, ["--edition", "elemental-2026", "--paid-role", WEB_PAID], /--guild is bound to elemental-dryrun/],
      // Bare ids say nothing about which server is which.
      [{ ELEMENTAL_GUILD_IDS: `${GUILD},${OTHER}` }, ["--edition", "elemental-dryrun"], /does not say which edition --guild is/],
      // One server bound to two editions, an edition bound to two servers, an unknown edition.
      [{ ELEMENTAL_GUILD_IDS: `elemental-dryrun:${GUILD},elemental-2026:${GUILD}` }, ["--edition", "elemental-dryrun"], /binds one server to two editions/],
      [{ ELEMENTAL_GUILD_IDS: `elemental-dryrun:${GUILD},elemental-dryrun:${OTHER}` }, ["--edition", "elemental-dryrun"], /binds elemental-dryrun to more than one server/],
      [{ ELEMENTAL_GUILD_IDS: `elemental-test:${GUILD}` }, ["--edition", "elemental-dryrun"], /not an edition/],
      [{ ELEMENTAL_GUILD_IDS: `elemental-dryrun:${GUILD}:x` }, ["--edition", "elemental-dryrun"], /edition:ID/],
      // Bound as the rehearsal by mistake, but it is the web's real server: still refused.
      [{ ELEMENTAL_GUILD_IDS: AS_REHEARSAL, ELEMENTAL_DISCORD_GUILD_ID: GUILD }, ["--edition", "elemental-dryrun"], /the web's real Elemental server/],
      // The event edition is only ever the web's real server.
      [{ ELEMENTAL_GUILD_IDS: AS_REAL, ELEMENTAL_DISCORD_GUILD_ID: OTHER }, ["--edition", "elemental-2026", "--paid-role", WEB_PAID], /not the web's real Elemental server/],
    ];
    for (const [env, flags, message] of cases) {
      const r = deps(s.rest, env);
      expect(await run(["--guild", GUILD, ...flags, "--apply"], r.d)).toBe(1);
      expect(r.all()).toMatch(message);
      // Refused before the token is used or the server is read.
      expect(r.tokens).toEqual([]);
    }
    expect(s.writes).toEqual([]);

    // Bound right, the same server goes through.
    const ok = deps(s.rest, { ELEMENTAL_GUILD_IDS: AS_REAL, ELEMENTAL_DISCORD_GUILD_ID: GUILD });
    expect(await run(["--guild", GUILD, "--edition", "elemental-2026", "--paid-role", WEB_PAID], ok.d)).toBe(0);
    expect(ok.all()).toMatch(/as elemental-2026/);
  });

  it("is a dry run by default: it reads the server, prints the plan and changes nothing", async () => {
    const s = fakeServer();
    const run1 = deps(s.rest);
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun"], run1.d)).toBe(0);
    expect(s.writes).toEqual([]);
    expect(run1.all()).toMatch(/Dry run \(nothing changes\)/);
    expect(run1.all()).toMatch(/plan {2}create role Host \(with Manage Events, to see \/el\)/);
    expect(run1.all()).toMatch(/plan {2}create voice channel campfire/);
    expect(run1.all()).toMatch(/plan {2}create category Fire teams/);
    expect(run1.all()).not.toContain(TOKEN);
  });

  it("--apply on an empty rehearsal server makes every role, channel and category, then a second run changes nothing", async () => {
    const s = fakeServer();
    const first = deps(s.rest);
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], first.d)).toBe(0);
    expect(s.roles.map((r) => r.name)).toEqual(expect.arrayContaining(["Host", "Helper", "Mentor", "Judge", "Safety", "Paid", "Water", "Aether"]));
    expect(s.channels.map((c) => c.name).sort()).toEqual(
      [
        "campfire",
        "news",
        "reports",
        "staff-testers",
        "start-here",
        "เวที",
        "ถามเจ้าของโจทย์",
        ...["water", "earth", "air", "fire", "aether"].map((e) => categoryName(e as never)),
        MENTOR_CATEGORY,
        ...Array.from({ length: MENTOR_ROOMS }, (_, i) => `mentor-${i + 1}`),
      ].sort(),
    );

    const ids = fragment(first.out);
    for (const k of ROLE_KEYS) expect(ids.role_ids[k]).toMatch(/^\d{17,20}$/);
    for (const k of CHANNEL_KEYS) expect(ids.channel_ids[k]).toMatch(/^\d{17,20}$/);
    expect(ids.element_category_ids.fire[0]).toMatch(/^\d{17,20}$/);
    expect(ids.channel_ids.mentor_rooms).toHaveLength(6);
    for (const id of ids.channel_ids.mentor_rooms) expect(id).toMatch(/^\d{17,20}$/);

    // /el visibility: the staff roles that use it hold Manage Events; Judge, Paid and the elements do not.
    const role = (k: string) => s.roles.find((r) => r.id === ids.role_ids[k])!;
    for (const k of ["host", "helper", "mentor", "safety"]) expect(BigInt(role(k).permissions) & EL_VISIBLE_PERMISSION).toBe(EL_VISIBLE_PERMISSION);
    for (const k of ["judge", "paid", "fire"]) expect(BigInt(role(k).permissions) & EL_VISIBLE_PERMISSION).toBe(BigInt(0));

    const second = deps(s.rest);
    const writes = s.writes.length;
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], second.d)).toBe(0);
    expect(s.writes.length).toBe(writes);
    expect(fragment(second.out)).toEqual(ids);
  });

  it("private channels: mirror is Host, Helper and Mentor; reports is Safety and Host; news and campfire are Paid and staff; never @everyone", async () => {
    const s = fakeServer();
    const r = deps(s.rest);
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], r.d)).toBe(0);
    const ids = fragment(r.out);
    const ch = (k: string) => s.channels.find((c) => c.id === ids.channel_ids[k])!;
    const roleSeers = (c: ChannelInfo) =>
      ROLE_KEYS.filter((k) => sees(c, ids.role_ids[k])).sort();

    for (const k of ["news", "campfire", "mirror", "reports"]) {
      expect(BigInt(overwrite(ch(k), GUILD)!.deny) & P.ViewChannel).toBe(P.ViewChannel);
      expect(sees(ch(k), BOT)).toBe(true);
    }
    expect(roleSeers(ch("mirror"))).toEqual(["helper", "host", "mentor"]);
    expect(roleSeers(ch("reports"))).toEqual(["host", "safety"]);
    expect(roleSeers(ch("news"))).toEqual(["helper", "host", "judge", "mentor", "paid", "safety"]);
    expect(roleSeers(ch("campfire"))).toEqual(["helper", "host", "judge", "mentor", "paid", "safety"]);
    // Students read news but never post there.
    expect(BigInt(overwrite(ch("news"), ids.role_ids.paid)!.deny) & P.SendMessages).toBe(P.SendMessages);
    // Element categories: private to the bot (team channels set their own overwrites).
    const fire = s.channels.find((c) => c.id === ids.element_category_ids.fire[0])!;
    expect(fire.type).toBe(4);
    expect(BigInt(overwrite(fire, GUILD)!.deny) & P.ViewChannel).toBe(P.ViewChannel);
    expect(fire.permission_overwrites!.map((o) => o.id).sort()).toEqual([BOT, GUILD].sort());
    // The bot's overwrite is a member overwrite; the rest are roles.
    expect(overwrite(ch("news"), BOT)!.type).toBe(1);
    expect(overwrite(ch("news"), ids.role_ids.paid)!.type).toBe(0);
  });

  it("mentor rooms: mentor-1 to mentor-6, voice, in the Mentor rooms category, for Paid, Host, Helper and Mentor, never a Judge alone", async () => {
    const s = fakeServer();
    const r = deps(s.rest);
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], r.d)).toBe(0);
    const ids = fragment(r.out);
    const category = s.channels.find((c) => c.name === MENTOR_CATEGORY)!;
    expect(category.type).toBe(4);
    const rooms = ids.channel_ids.mentor_rooms.map((id) => s.channels.find((c) => c.id === id)!);
    expect(rooms.map((c) => c.name)).toEqual(["mentor-1", "mentor-2", "mentor-3", "mentor-4", "mentor-5", "mentor-6"]);
    for (const room of [category, ...rooms]) {
      if (room !== category) {
        expect(room.type).toBe(2);
        expect(room.parent_id).toBe(category.id);
      }
      expect(BigInt(overwrite(room, GUILD)!.deny) & P.ViewChannel).toBe(P.ViewChannel);
      expect(ROLE_KEYS.filter((k) => sees(room, ids.role_ids[k])).sort()).toEqual(["helper", "host", "mentor", "paid"]);
      expect(sees(room, BOT)).toBe(true);
      expect(overwrite(room, ids.role_ids.judge)).toBeUndefined();
    }
    for (const room of rooms) expect(BigInt(overwrite(room, ids.role_ids.paid)!.allow) & P.Connect).toBe(P.Connect);
  });

  it("the real server never gets a new Paid role: it uses the web's, from --paid-role or the web's env", async () => {
    const none = fakeServer();
    const refused = deps(none.rest, { ELEMENTAL_GUILD_IDS: AS_REAL });
    expect(await run(["--guild", GUILD, "--edition", "elemental-2026", "--apply"], refused.d)).toBe(1);
    expect(refused.all()).toMatch(/Paid role must be the web's ELEMENTAL_DISCORD_ROLE_ID/);
    expect(none.writes).toEqual([]);

    const s = fakeServer({ paid: true });
    const viaEnv = deps(s.rest, { ELEMENTAL_GUILD_IDS: AS_REAL, ELEMENTAL_DISCORD_GUILD_ID: GUILD, ELEMENTAL_DISCORD_ROLE_ID: WEB_PAID });
    expect(await run(["--guild", GUILD, "--edition", "elemental-2026", "--apply"], viaEnv.d)).toBe(0);
    expect(fragment(viaEnv.out).role_ids.paid).toBe(WEB_PAID);
    expect(s.roles.filter((r) => r.name === "Paid")).toHaveLength(0);

    const t = fakeServer({ paid: true });
    const viaFlag = deps(t.rest, { ELEMENTAL_GUILD_IDS: AS_REAL });
    expect(await run(["--guild", GUILD, "--edition", "elemental-2026", "--paid-role", WEB_PAID], viaFlag.d)).toBe(0);
    expect(fragment(viaFlag.out).role_ids.paid).toBe(WEB_PAID);
  });

  it("says what a person must fix in section D: missing bot permissions refuse, the bot's role below Paid warns", async () => {
    const s = fakeServer({ paid: true, botPerms: P.ManageRoles | P.ManageChannels, botPosition: 1 });
    const r = deps(s.rest, { ELEMENTAL_GUILD_IDS: AS_REAL });
    expect(await run(["--guild", GUILD, "--edition", "elemental-2026", "--paid-role", WEB_PAID], r.d)).toBe(1);
    expect(r.all()).toMatch(/refused: The bot's role is missing: Manage Events, Read Message History/);
    expect(r.all()).toMatch(/Drag the bot's role above Elemental 2026/);
    expect(s.writes).toEqual([]);
  });

  it("preflight: one missing permission (Create Private Threads, Connect) stops --apply before any change", async () => {
    for (const lacking of [P.CreatePrivateThreads, P.Connect, P.Speak, P.UseVAD]) {
      const s = fakeServer({ botPerms: BOT_PERMS & ~lacking });
      const r = deps(s.rest);
      expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], r.d)).toBe(1);
      expect(r.all()).toMatch(/refused: The bot's role is missing/);
      expect(r.all()).toMatch(/Nothing was changed\./);
      expect(s.writes).toEqual([]);
    }
    // With all of them, the same run goes through.
    const ok = fakeServer();
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], deps(ok.rest).d)).toBe(0);
  });

  it("the permission integer covers every bit any overwrite uses, here and in the bot's team channels", () => {
    let used = BigInt(0);
    const add = (list: { allow: bigint; deny: bigint }[]) => list.forEach((o) => (used |= o.allow | o.deny));
    for (const key of SETUP_CHANNEL_KEYS) add(channelOverwrites(key));
    add(mentorRoomOverwrites());
    add(categoryOverwrites());
    used |= MEMBER_ALLOW | BOT_ALLOW | EVERYONE_DENY;
    // The team voice rooms: every bit their overwrites allow or deny.
    used |= VOICE_NEEDS | VOICE_MEMBER_ALLOW | VOICE_STAFF_ALLOW | VOICE_STAFF_DENY | VOICE_EVERYONE_DENY | VOICE_BOT_ALLOW;
    const integer = BigInt(BOT_PERMISSION_INTEGER);
    expect(used & ~integer).toBe(BigInt(0));
    expect(integer & P.CreatePrivateThreads).toBe(P.CreatePrivateThreads);
    expect(BOT_PERMISSION_INTEGER).toBe("2252188813478992");
  });

  it("keeps what a person set on an existing channel, and warns when someone else can see a private one", async () => {
    const s = fakeServer();
    const first = deps(s.rest);
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], first.d)).toBe(0);
    const ids = fragment(first.out);
    const reports = s.channels.find((c) => c.id === ids.channel_ids.reports)!;
    const stranger = "850000000000000001";
    reports.permission_overwrites!.push({ id: stranger, type: 0, allow: String(P.ViewChannel), deny: "0" });
    const again = deps(s.rest);
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun"], again.d)).toBe(0);
    expect(again.all()).toMatch(new RegExp(`reports \\(#reports\\) also lets role ${stranger} see it`));
    // It never removes an overwrite.
    expect(s.writes.some((w) => w.method === "DELETE")).toBe(false);
  });

  it("section D's permission integer in the runbook is the one this script checks", () => {
    const runbook = fs.readFileSync(path.join(__dirname, "..", "..", "..", "docs", "runbooks", "elemental-island.md"), "utf8");
    expect(runbook).toContain(`integer \`${BOT_PERMISSION_INTEGER}\``);
    expect(BigInt(BOT_PERMISSION_INTEGER) & EL_VISIBLE_PERMISSION).toBe(EL_VISIBLE_PERMISSION);
  });

  it("the stage เวที and the forum ถามเจ้าของโจทย์: made in the event category, Paid and staff only, never in seed.json", async () => {
    const s = fakeServer();
    // Staff keep the event channels in a category of their own.
    const EVENT = "850000000000000010";
    s.channels.push({ id: EVENT, name: "Elemental", type: 4, permission_overwrites: [] });
    s.channels.push({ id: "850000000000000011", name: "start-here", type: 0, parent_id: EVENT, permission_overwrites: [] });
    const dry = deps(s.rest);
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun"], dry.d)).toBe(0);
    expect(dry.all()).toMatch(/plan {2}create stage channel เวที \(stage\)/);
    expect(dry.all()).toMatch(/plan {2}create forum ถามเจ้าของโจทย์ \(questions\)/);

    const r = deps(s.rest);
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], r.d)).toBe(0);
    const ids = fragment(r.out);
    expect(ids.channel_ids).not.toHaveProperty("stage");
    expect(ids.channel_ids).not.toHaveProperty("questions");
    const stage = s.channels.find((c) => c.name === "เวที")!;
    const forum = s.channels.find((c) => c.name === "ถามเจ้าของโจทย์")!;
    expect([stage.type, forum.type]).toEqual([13, 15]);
    expect([stage.parent_id, forum.parent_id]).toEqual([EVENT, EVENT]);
    expect(forum.available_tags!.map((t) => t.name)).toEqual(["น้ำ", "ดิน", "ลม", "ไฟ", "อีเธอร์"]);
    expect(QUESTION_TAGS).toEqual(["น้ำ", "ดิน", "ลม", "ไฟ", "อีเธอร์"]);

    const allow = (ch: ChannelInfo, id: string) => BigInt(overwrite(ch, id)?.allow ?? "0");
    for (const ch of [stage, forum]) {
      expect(BigInt(overwrite(ch, GUILD)!.deny) & P.ViewChannel).toBe(P.ViewChannel);
      expect(ROLE_KEYS.filter((k) => sees(ch, ids.role_ids[k])).sort()).toEqual(["helper", "host", "judge", "mentor", "paid", "safety"]);
      expect(sees(ch, BOT)).toBe(true);
    }
    // Stage: Paid listen, staff speak.
    expect(allow(stage, ids.role_ids.paid)).toBe(P.ViewChannel | P.Connect);
    for (const k of ["host", "helper", "mentor", "safety", "judge"]) expect(allow(stage, ids.role_ids[k])).toBe(P.ViewChannel | P.Connect | P.Speak);
    // Forum: everyone in it reads, posts, answers and reacts.
    const post = P.ViewChannel | P.ReadMessageHistory | P.SendMessages | P.SendMessagesInThreads | P.AddReactions;
    for (const k of ["paid", "host", "helper", "mentor", "safety", "judge"]) expect(allow(forum, ids.role_ids[k])).toBe(post);

    // Again: nothing to do.
    const again = deps(s.rest);
    const writes = s.writes.length;
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--apply"], again.d)).toBe(0);
    expect(s.writes.length).toBe(writes);
    expect(again.all()).toMatch(/ok {4}stage: #เวที/);
    expect(again.all()).toMatch(/ok {4}questions: #ถามเจ้าของโจทย์/);
  });

  it("adopts the hand-made stage and forum by name or --channel id: never renamed, moved or deleted; missing tags added, a person's tags kept", async () => {
    const s = fakeServer();
    const STAGE_ID = "850000000000000021";
    const FORUM_ID = "850000000000000022";
    const ELSEWHERE = "850000000000000023";
    s.channels.push({ id: ELSEWHERE, name: "Other", type: 4, permission_overwrites: [] });
    s.channels.push({ id: STAGE_ID, name: "Opening Stage", type: 13, parent_id: ELSEWHERE, permission_overwrites: [] });
    s.channels.push({
      id: FORUM_ID,
      name: "ถามเจ้าของโจทย์",
      type: 15,
      parent_id: null,
      permission_overwrites: [],
      available_tags: [
        { id: "850000000000000031", name: "น้ำ" },
        { id: "850000000000000032", name: "ทั่วไป" },
      ],
    });
    const r = deps(s.rest);
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--channel", `stage=${STAGE_ID}`, "--apply"], r.d)).toBe(0);
    expect(s.channels.filter((c) => c.type === 13 || c.type === 15)).toHaveLength(2);
    const stage = s.channels.find((c) => c.id === STAGE_ID)!;
    expect(stage.name).toBe("Opening Stage");
    expect(stage.parent_id).toBe(ELSEWHERE);
    expect(sees(stage, GUILD)).toBe(false);
    const forum = s.channels.find((c) => c.id === FORUM_ID)!;
    expect(forum.available_tags).toEqual([
      { id: "850000000000000031", name: "น้ำ" },
      { id: "850000000000000032", name: "ทั่วไป" },
      ...["ดิน", "ลม", "ไฟ", "อีเธอร์"].map((name) => ({ id: expect.any(String), name })),
    ]);
    expect(r.all()).toMatch(/done {2}added tags ดิน, ลม, ไฟ, อีเธอร์ to questions/);
    expect(s.writes.some((w) => w.method === "DELETE")).toBe(false);

    // A --channel id of the wrong kind is refused, nothing changed.
    const bad = deps(s.rest);
    const before = s.writes.length;
    expect(await run(["--guild", GUILD, "--edition", "elemental-dryrun", "--channel", `questions=${STAGE_ID}`, "--apply"], bad.d)).toBe(1);
    expect(bad.all()).toMatch(/questions: 850000000000000021 is the wrong kind of channel/);
    expect(s.writes.length).toBe(before);
  });

  it("parses its flags", () => {
    expect(() => parseArgs([])).toThrow(/--guild is required/);
    expect(() => parseArgs(["--guild", "abc"])).toThrow(/server id/);
    expect(() => parseArgs(["--guild", GUILD])).toThrow(/--edition is required/);
    expect(() => parseArgs(["--guild", GUILD, "--edition", "elemental-live"])).toThrow(/--edition takes/);
    expect(() => parseArgs(["--guild", GUILD, "--edition", "elemental-dryrun", "--role", "boss=830000000000000009"])).toThrow(/KEY=ID/);
    const o = parseArgs(["--guild", GUILD, "--edition", "elemental-dryrun", "--role", "host=830000000000000009", "--channel=news=860000000000000001", "--category", "fire=870000000000000001"]);
    expect(o.roles.get("host")).toBe("830000000000000009");
    expect(o.channels.get("news")).toBe("860000000000000001");
    expect(o.categories.get("fire")).toBe("870000000000000001");
    expect(o.apply).toBe(false);
    const extra = parseArgs(["--guild", GUILD, "--edition", "elemental-dryrun", "--channel", "stage=860000000000000002", "--channel=questions=860000000000000003"]);
    expect(extra.channels.get("stage")).toBe("860000000000000002");
    expect(extra.channels.get("questions")).toBe("860000000000000003");
  });
});
