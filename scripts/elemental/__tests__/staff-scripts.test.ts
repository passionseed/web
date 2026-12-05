/**
 * @jest-environment node
 *
 * Unit tests for the Elemental staff scripts, with no database: the seed's
 * event dates against facts.ts, config checks, the CSV and messages formats,
 * and set-role-password with a fake database (nothing secret printed). The
 * same scripts run against a real Postgres in staff-scripts.int.test.ts.
 */
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { adminClientConfig, describeError, elCode, UsageError, type DbClient, type Deps } from "../admin-db";
import { parseArgs as importArgs, proposeElements } from "../import-teams";
import { claimsCsv, claimsMessages, csvCell, parseArgs as issueArgs, type ClaimRow } from "../issue-claims";
import { dayRange, EVENT_DEFAULTS, eventSchedule, parseArgs as seedArgs, parseConfig, scheduleProblems } from "../seed";
import { roleClientConfig, run as setRolePassword } from "../set-role-password";

const GUILD = "800000000000000001";
const OTHER = "800000000000000002";
const BOARD = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ELEMENTS = ["water", "earth", "air", "fire", "aether"];

function guild(guildId: string, edition: string, extra: Record<string, unknown> = {}) {
  const base = edition === "elemental-2026" ? 0 : 10;
  return {
    guild_id: guildId,
    edition,
    boards: Object.fromEntries(ELEMENTS.map((el, i) => [el, [BOARD(base + i)]])),
    ...extra,
  };
}

describe("seed: event dates", () => {
  it("defaults to the programme in facts.ts (ELEMENTAL.schedule), with the founder's nights (2026-11-30)", () => {
    const open = ELEMENTAL.schedule.filter((item) => item.kind === "open");
    expect(open).toHaveLength(1);
    expect(EVENT_DEFAULTS.openingDay).toBe(open[0].date);
    expect(EVENT_DEFAULTS.openingAt).toBe(open[0].time);

    // Nights from the opening to hand-in (the last 'due' entry, Thu 10 Dec 18:00), then Demo Day.
    const handIn = ELEMENTAL.schedule.filter((item) => item.kind === "due").map((item) => item.date).sort().pop();
    expect(handIn).toBe("2026-12-10");
    expect(EVENT_DEFAULTS.firstDay).toBe(open[0].date);
    expect(EVENT_DEFAULTS.lastDay).toBe(handIn);
    expect(EVENT_DEFAULTS.demoDay).toBe(ELEMENTAL.demoDay.date);
    expect(EVENT_DEFAULTS.demoDay).toBe(ELEMENTAL.endDate);
    // The Demo Day post goes before Demo Day starts.
    expect(EVENT_DEFAULTS.demoAt < ELEMENTAL.demoDay.time.slice(0, 5)).toBe(true);

    const schedule = eventSchedule(seedArgs([]).dates);
    expect(schedule).toEqual({
      "2026-12-04": { opening_at: "19:00", call_at: "19:55", card_at: "20:30" },
      ...Object.fromEntries(
        ["05", "06", "07", "08", "09"].map((d) => [`2026-12-${d}`, { call_at: "19:55", card_at: "20:30", nudge_at: "21:00" }]),
      ),
      // Hand-in closes at 18:00 on Thu 10 Dec, so that night has no 21:00 check-in nudge.
      "2026-12-10": { call_at: "19:55", card_at: "20:30" },
      "2026-12-12": { demo_at: "12:00" },
    });
    expect(scheduleProblems(schedule)).toEqual([]);
  });

  it("takes the dates as flags", () => {
    const { dates } = seedArgs([
      "--opening", "2026-12-05T18:30", "--days", "2026-12-05,2026-12-06,2026-12-07", "--call-at=20:00", "--card-at", "21:00",
      "--nudge-at", "21:30", "--demo", "2026-12-08T11:00",
    ]);
    // The nudge skips the opening night and the last (hand-in) night.
    expect(eventSchedule(dates)).toEqual({
      "2026-12-05": { opening_at: "18:30", call_at: "20:00", card_at: "21:00" },
      "2026-12-06": { call_at: "20:00", card_at: "21:00", nudge_at: "21:30" },
      "2026-12-07": { call_at: "20:00", card_at: "21:00" },
      "2026-12-08": { demo_at: "11:00" },
    });
    expect(() => seedArgs(["--demo", "2026-12-12"])).toThrow(/--demo takes/);
    expect(() => seedArgs(["--opening", "2026-12-13T19:00"])).toThrow(/must fall on one of --days/);
    expect(() => seedArgs(["--card-at", "8pm"])).toThrow(UsageError);
    expect(() => seedArgs(["--days", "2026-12-07..2026-12-04"])).toThrow(/before the first/);
  });
});

describe("seed: config", () => {
  it("accepts a real guild and a rehearsal guild", () => {
    const { config, warnings } = parseConfig({
      real_guild_id: GUILD,
      guilds: [
        guild(GUILD, "elemental-2026", { team_create_opens_at: null, tester_cap: 12 }),
        guild(OTHER, "elemental-dryrun", { schedule: { "2026-12-02": { call_at: "19:55", card_at: "20:30" } } }),
      ],
    });
    expect(config.guilds.map((g) => [g.guildId, g.edition])).toEqual([
      [GUILD, "elemental-2026"],
      [OTHER, "elemental-dryrun"],
    ]);
    expect(config.guilds[0].optional).toEqual({ team_create_opens_at: null, tester_cap: 12 });
    expect(warnings.join("\n")).toMatch(/no role_ids/);
  });

  it("names a missing element board", () => {
    const g = guild(GUILD, "elemental-2026");
    delete (g.boards as Record<string, string[]>).aether;
    expect(() => parseConfig({ real_guild_id: GUILD, guilds: [g] })).toThrow(
      `guild ${GUILD}.boards.aether: missing; every element needs at least one whiteboard id`,
    );
  });

  it("refuses the real guild on a rehearsal edition, and any other guild on the event", () => {
    expect(() => parseConfig({ real_guild_id: GUILD, guilds: [guild(GUILD, "elemental-dryrun")] })).toThrow(
      /refusing to map the real hackathon guild/,
    );
    expect(() => parseConfig({ real_guild_id: GUILD, guilds: [guild(OTHER, "elemental-2026")] })).toThrow(
      /only real_guild_id may use the event edition/,
    );
    expect(() => parseConfig({ guilds: [guild(GUILD, "elemental-2026")] })).toThrow(/set real_guild_id/);
  });

  it("refuses a schedule on the event guild, bad ids, unknown keys and an offset-less window", () => {
    const problems = (() => {
      try {
        parseConfig({
          real_guild_id: GUILD,
          guilds: [
            guild(GUILD, "elemental-2026", {
              schedule: {},
              role_ids: { host: "123", boss: GUILD },
              team_create_opens_at: "2026-12-04T20:00",
              colour: "red",
            }),
          ],
        });
        return "";
      } catch (error) {
        return (error as Error).message;
      }
    })();
    expect(problems).toMatch(/schedule: the event guild's schedule comes from the flags/);
    expect(problems).toMatch(/role_ids\.host: must be a Discord id string/);
    expect(problems).toMatch(/role_ids: unknown key boss/);
    expect(problems).toMatch(/team_create_opens_at: must be an ISO time with an offset/);
    expect(problems).toMatch(/unknown key colour/);
  });

  it("mirrors the SQL schedule check", () => {
    expect(scheduleProblems({ "2026-12-02": { call_at: "19:55" } })).toEqual(["2026-12-02: card_at is required"]);
    expect(scheduleProblems({ "2026-12-12": { demo_at: "12:00" } })).toEqual([]);
    expect(scheduleProblems({ "2026-12-05": { call_at: "19:55", card_at: "20:30", nudge_at: "21:00" } })).toEqual([]);
    expect(scheduleProblems({ "2026-12-05": { nudge_at: "21:00" } })).toEqual([
      "2026-12-05: call_at is required",
      "2026-12-05: card_at is required",
    ]);
    expect(scheduleProblems({ "2026-12-05": { demo_at: "12:00", party_at: "20:00" } })).toEqual(["2026-12-05: unknown key party_at"]);
    expect(scheduleProblems({ "2026-02-30": { call_at: "19:55", card_at: "24:00" } })).toEqual([
      "2026-02-30: not a YYYY-MM-DD day",
      '2026-02-30.card_at: must be "HH:MM"',
    ]);
  });
});

describe("issue-claims: formats", () => {
  const rows: ClaimRow[] = [
    { registration_id: "r-1", team_name: "Team, \"A\"", position: 2, code: "BBBBBBBB", state: "new" },
    { registration_id: "r-1", team_name: "Team, \"A\"", position: 1, code: "AAAAAAAA", state: "existing" },
    { registration_id: "r-2", team_name: "=HYPERLINK(1)", position: 6, code: null, state: "over_cap" },
  ];

  it("writes exactly four columns, quoted and formula-safe", () => {
    expect(claimsCsv(rows).split("\n")).toEqual([
      "registration_id,team_name,position,code",
      'r-1,"Team, ""A""",2,BBBBBBBB',
      'r-1,"Team, ""A""",1,AAAAAAAA',
      "r-2,'=HYPERLINK(1),6,",
      "",
    ]);
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell(null)).toBe("");
  });

  it("writes messages with codes by position and no team name", () => {
    const text = claimsMessages(rows);
    expect(text).not.toContain("Team");
    expect(text).not.toContain("HYPERLINK");
    expect(text).not.toContain("r-2");
    expect(text.indexOf("AAAAAAAA")).toBeLessThan(text.indexOf("BBBBBBBB"));
    expect(text).toMatch(/คนที่ 1: AAAAAAAA\n.*คนที่ 2: BBBBBBBB/);
    expect(text).toContain("[TH-REVIEW]");
  });

  it("refuses --rehearsal on elemental-2026 and defaults rehearsal to elemental-dryrun", () => {
    expect(() => issueArgs(["--rehearsal", "5", "--edition", "elemental-2026"])).toThrow(/Refusing --rehearsal on elemental-2026/);
    expect(issueArgs(["--rehearsal", "5"])).toMatchObject({ edition: "elemental-dryrun", rehearsal: 5 });
    expect(issueArgs([])).toMatchObject({ edition: "elemental-2026", rehearsal: null });
    expect(() => issueArgs(["--rehearsal", "201"])).toThrow(/1 to 200/);
  });
});

describe("admin connection", () => {
  const PW = "admin-pw-9f8e7d6c5b4a";
  const URL_ = `postgresql://postgres.abcdefghijklmnopqrst:${PW}@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=disable`;

  it("keeps TLS on whatever the URL says, and refuses the bot's own login", () => {
    const config = adminClientConfig(URL_, "test");
    expect(config.ssl).toMatchObject({ rejectUnauthorized: true });
    expect(roleClientConfig(config, "p".repeat(40)).user).toBe("elemental_bot.abcdefghijklmnopqrst");
    expect(() => adminClientConfig("postgresql://elemental_bot:x@127.0.0.1/postgres", "test")).toThrow(/not as elemental_bot/);
    expect(() => adminClientConfig("nope", "test")).toThrow(/ELEMENTAL_ADMIN_DATABASE_URL is not a valid URL/);
  });

  it("blanks secrets in errors and reads el: codes", () => {
    expect(describeError({ code: "28P01", message: `bad password ${PW}` }, [PW])).toBe("SQLSTATE 28P01: bad password ***");
    expect(elCode(new Error("el:not_rehearsal"))).toBe("not_rehearsal");
    expect(elCode(new Error("other"))).toBeNull();
  });
});

describe("set-role-password with a fake database", () => {
  const PW = "admin-pw-9f8e7d6c5b4a";
  const BOT_PW = "b".repeat(16) + "0123456789abcdef0123456789abcdef";
  const ADMIN = `postgresql://postgres:${PW}@db.example.invalid:5432/postgres`;

  function fake(opts: { canLogin?: boolean; exposed?: number; anonToo?: number; loginFails?: boolean } = {}) {
    const out: string[] = [];
    const err: string[] = [];
    const statements: string[] = [];
    let canLogin = opts.canLogin ?? false;
    const deps: Deps = {
      env: { ELEMENTAL_ADMIN_DATABASE_URL: ADMIN, ELEMENTAL_BOT_PASSWORD: BOT_PW },
      async connect(config): Promise<DbClient> {
        const asBot = String(config.user).startsWith("elemental_bot");
        if (asBot && (opts.loginFails || !canLogin)) throw Object.assign(new Error(`password authentication failed ${BOT_PW}`), { code: "28P01" });
        return {
          async query(sql: string) {
            statements.push(sql);
            if (asBot) return { rows: [{ who: "elemental_bot", settings_ok: true, reads_claims: false, functions: 30 }] };
            if (sql.includes("rolcanlogin")) return { rows: [{ rolname: "elemental_bot", rolcanlogin: canLogin, rolconnlimit: 10 }] };
            if (sql.includes("granted")) return { rows: [{ total: 30, granted: 30 }] };
            if (sql.includes("definer function")) {
              return {
                rows: [
                  ...Array.from({ length: opts.exposed ?? 0 }, () => ({ kind: "definer function", object: "public.f()", anon_too: false })),
                  ...Array.from({ length: opts.anonToo ?? 0 }, (_, k) => ({ kind: "definer function", object: `public.is_admin_${k}()`, anon_too: true })),
                ],
              };
            }
            if (/^ALTER ROLE/.test(sql)) canLogin = true;
            return { rows: [] };
          },
          async end() {},
        };
      },
      out: (line) => out.push(line),
      err: (line) => err.push(line),
    };
    return { deps, out, err, statements, all: () => [...out, ...err].join("\n") };
  }

  it("sets a SCRAM verifier, logs in, and never prints a secret", async () => {
    const f = fake();
    expect(await setRolePassword([], f.deps)).toBe(0);
    const alter = f.statements.find((s) => s.startsWith("ALTER ROLE"))!;
    expect(alter).toMatch(/^ALTER ROLE "elemental_bot" WITH LOGIN PASSWORD 'SCRAM-SHA-256\$4096:/);
    expect(alter).not.toContain(BOT_PW);
    expect(f.all()).toMatch(/login ok as elemental_bot/);
    for (const secret of [PW, BOT_PW, ADMIN]) expect(f.all()).not.toContain(secret);
  });

  it("refuses to set when the role can reach other definer functions", async () => {
    const f = fake({ exposed: 1 });
    expect(await setRolePassword([], f.deps)).toBe(1);
    expect(f.statements.some((s) => s.startsWith("ALTER ROLE"))).toBe(false);
    expect(await setRolePassword(["--accept-exposure"], fake({ exposed: 1 }).deps)).toBe(0);
  });

  it("definer functions anon can run too (PUBLIC) are a warning list, never a refusal", async () => {
    const f = fake({ anonToo: 26 });
    expect(await setRolePassword([], f.deps)).toBe(0);
    expect(f.statements.some((s) => s.startsWith("ALTER ROLE"))).toBe(true);
    expect(f.out.join("\n")).toMatch(/exposure outside elemental_bot_\*: none/);
    expect(f.out.join("\n")).toMatch(/warning: 26 definer function\(s\) outside elemental_bot_\* that anon can execute too/);
    expect(f.out.join("\n")).toContain("public.is_admin_0()");
    expect(f.err).toEqual([]);

    const check = fake({ canLogin: true, anonToo: 26 });
    expect(await setRolePassword(["--check"], check.deps)).toBe(0);
    expect(check.out.join("\n")).toMatch(/Check passed\./);

    // Mixed: only the bot-only one counts, and it still refuses.
    const mixed = fake({ exposed: 1, anonToo: 3 });
    expect(await setRolePassword([], mixed.deps)).toBe(1);
    expect(mixed.err.join("\n")).toMatch(/exposure outside elemental_bot_\*: 1 object\(s\)/);
  });

  it("--check changes nothing and blanks the password in a failed login", async () => {
    const f = fake({ canLogin: true, loginFails: true });
    expect(await setRolePassword(["--check"], f.deps)).toBe(1);
    expect(f.statements.some((s) => s.startsWith("ALTER ROLE"))).toBe(false);
    expect(f.all()).toMatch(/login FAILED \(SQLSTATE 28P01: password authentication failed \*\*\*\)/);
    for (const secret of [PW, BOT_PW, ADMIN]) expect(f.all()).not.toContain(secret);
  });

  it("explains a missing or weak password without echoing it", async () => {
    const f = fake();
    f.deps.env.ELEMENTAL_BOT_PASSWORD = "short-secret";
    expect(await setRolePassword([], f.deps)).toBe(2);
    expect(f.all()).toMatch(/must be 32 to 128 characters/);
    expect(f.all()).not.toContain("short-secret");
    f.deps.env.ELEMENTAL_BOT_PASSWORD = undefined;
    expect(await setRolePassword([], f.deps)).toBe(2);
    expect(f.all()).toMatch(/Missing required environment variable: ELEMENTAL_BOT_PASSWORD/);
  });
});

describe("import-teams: the balanced element proposal (founder decision 2026-11-30)", () => {
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

  it("fills the emptiest element first, ties in the fixed order", () => {
    const p = proposeElements({ water: 3, earth: 1, air: 1, fire: 4, aether: 0 }, [id(1), id(2), id(3), id(4), id(5)]);
    expect([...p.values()]).toEqual(["aether", "earth", "air", "aether", "earth"]);
  });

  it("evens out from nothing, and every team gets exactly one element", () => {
    const ids = Array.from({ length: 12 }, (_, n) => id(n));
    const p = proposeElements({}, ids);
    expect([...p.keys()]).toEqual(ids);
    const per = ELEMENTS.map((e) => [...p.values()].filter((v) => v === e).length);
    expect(Math.max(...per) - Math.min(...per)).toBeLessThanOrEqual(1);
    expect(per.reduce((a, b) => a + b, 0)).toBe(12);
  });

  it("proposes nothing for no team, and takes --propose-out", () => {
    expect(proposeElements({ water: 1 }, []).size).toBe(0);
    expect(importArgs(["--dry-run", "--propose-out", "/tmp/x.json"]).proposeOut).toBe("/tmp/x.json");
    expect(importArgs([]).proposeOut).toMatch(/scripts\/elemental\/local\/proposed-elements\.json$/);
  });
});
