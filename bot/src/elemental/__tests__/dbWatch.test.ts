/**
 * @jest-environment node
 */
import { ElementalDbError } from "../api";
import { normalizeSettings, type ElementalRuntime, type ElementalSettings } from "../context";
import { parseElementalEnv } from "../env";
import {
  DB_WATCH_FN,
  IDLE,
  LIMITS,
  createDbWatch,
  parseHealth,
  problemsIn,
  saveAverage,
  startDbWatch,
  step,
  type DbHealth,
  type Sample,
} from "../dbWatch";

// Made-up snowflakes only.
const REAL = "100000000000000001";
const DRY = "100000000000000002";
const STAFF_CH = "700000000000000001";
const DRY_CH = "700000000000000002";
const HOST = "800000000000000001";
const SETTINGS: Record<string, ElementalSettings> = {
  [REAL]: normalizeSettings({ guild_id: REAL, edition: "elemental-2026", edition_kind: "event", channels: { mirror: STAFF_CH }, roles: { host: HOST } }, REAL)!,
  [DRY]: normalizeSettings({ guild_id: DRY, edition: "elemental-dryrun", edition_kind: "rehearsal", channels: { mirror: DRY_CH } }, DRY)!,
};
const channelFor = (s: ElementalSettings) => s.channels.mirror ?? s.channels.reports ?? null;

const STARTED = "2026-12-04T15:28:22Z";
const health = (over: Partial<DbHealth> = {}): DbHealth => ({
  connections: 30,
  max_connections: 60,
  active: 2,
  stuck: 0,
  lock_waits: 0,
  saves: 1000,
  save_ms: 500_000,
  biggest_board_kb: 120,
  started_at: STARTED,
  ...over,
});
const at = (minute: number) => Date.parse("2026-12-05T10:00:00Z") + minute * 60_000;
const sample = (minute: number, over: Partial<Sample> = {}): Sample => ({ at: at(minute), ms: 40, ok: true, health: health(), ...over });

describe("parseHealth", () => {
  it("reads the function's jsonb, bigints arriving as strings", () => {
    expect(parseHealth({ ...health(), saves: "1200", save_ms: "600000" })).toMatchObject({ saves: 1200, save_ms: 600000 });
    expect(parseHealth({ ...health(), saves: null, save_ms: null })).toMatchObject({ saves: null, save_ms: null });
  });
  it("refuses anything without connections and a max", () => {
    expect(parseHealth(null)).toBeNull();
    expect(parseHealth({ connections: 5 })).toBeNull();
    expect(parseHealth({ connections: 5, max_connections: 0 })).toBeNull();
  });
});

describe("problemsIn", () => {
  it("says nothing about a healthy database, or before 3 reads", () => {
    expect(problemsIn([sample(0), sample(1), sample(2)])).toEqual([]);
    expect(problemsIn([sample(0, { ok: false, health: null }), sample(1, { ok: false, health: null })])).toEqual([]);
  });

  it("calls the database down after 3 unanswered reads in a row, and only then", () => {
    const down = { ok: false, health: null };
    expect(problemsIn([sample(0), sample(1, down), sample(2, down)])).toEqual([]);
    expect(problemsIn([sample(0, down), sample(1, down), sample(2, down)]).map((p) => p.key)).toEqual(["down"]);
  });

  it("flags slow reads, nearly full connections and stuck queries when each holds 3 reads", () => {
    const bad = { ms: 4_200, health: health({ connections: 52, stuck: 4 }) };
    const keys = problemsIn([sample(0, bad), sample(1, bad), sample(2, bad)]).map((p) => p.key);
    expect(keys).toEqual(["slow", "connections", "stuck"]);
    // Slow and unanswered reads mixed still count as slow.
    const mixed = [sample(0, { ms: 3_500 }), sample(1, { ok: false, health: null, ms: 15_000 }), sample(2, { ms: 5_000 })];
    expect(problemsIn(mixed).map((p) => p.key)).toEqual(["slow"]);
    // 50 of 60 is under 85%: not nearly full.
    const fifty = { health: health({ connections: 50 }) };
    expect(problemsIn([sample(0, fifty), sample(1, fifty), sample(2, fifty)])).toEqual([]);
  });

  it("flags slow whiteboard saves from the last 5 minutes, not from before a restart", () => {
    const slow = [0, 1, 2, 3, 4, 5].map((m) => sample(m, { health: health({ saves: 1000 + m * 2, save_ms: 500_000 + m * 2 * 2_500 }) }));
    const p = problemsIn(slow);
    expect(p.map((x) => x.key)).toEqual(["saves"]);
    expect(p[0].text).toContain("2.5");
    expect(saveAverage(slow, LIMITS.saveWindow)).toEqual({ ms: 2_500, count: 10 });
    // Too few saves to say anything.
    const few = [0, 1, 2, 3, 4, 5].map((m) => sample(m, { health: health({ saves: 1000 + (m > 4 ? 3 : 0), save_ms: 500_000 + (m > 4 ? 30_000 : 0) }) }));
    expect(problemsIn(few)).toEqual([]);
    // Counters reset on a restart: never a negative or mixed average.
    const restarted = [sample(0), sample(1), sample(2, { health: health({ saves: 4, save_ms: 40_000, started_at: "2026-12-05T10:02:00Z" }) })];
    expect(saveAverage(restarted, LIMITS.saveWindow)).toBeNull();
  });
});

describe("step", () => {
  const down = [{ key: "down" as const, text: "down" }];
  const conn = [{ key: "connections" as const, text: "conn" }];

  it("posts once when trouble starts, again only for a new kind, and the all-clear after 3 good reads", () => {
    let r = step(IDLE, down, at(0));
    expect(r.post).toEqual({ kind: "alert", problems: down });
    r = step(r.state, down, at(1));
    expect(r.post).toBeNull();
    r = step(r.state, [...down, ...conn], at(2));
    expect(r.post).toEqual({ kind: "more", problems: conn });
    r = step(r.state, [], at(3));
    r = step(r.state, [], at(4));
    expect(r.post).toBeNull();
    // A relapse resets the clear count.
    r = step(r.state, down, at(5));
    expect(r.post).toBeNull();
    r = step(r.state, [], at(6));
    r = step(r.state, [], at(7));
    r = step(r.state, [], at(8));
    expect(r.post).toEqual({ kind: "clear", minutes: 8 });
    expect(r.state).toEqual(IDLE);
  });
});

function runtime(opts: { reads: (() => unknown)[]; refreshFails?: boolean; settingsGetFails?: boolean }) {
  const calls: string[] = [];
  let i = 0;
  const rt = {
    env: { guildIds: [DRY, REAL] },
    settings: {
      get: async (id: string) => {
        if (opts.settingsGetFails) throw new Error("down");
        return SETTINGS[id] ?? null;
      },
      peek: (id: string) => SETTINGS[id],
      refresh: async () => {
        calls.push("refresh");
        if (opts.refreshFails) throw new Error("down");
      },
    },
    api: {
      call: async (fn: string) => {
        calls.push(fn);
        const read = opts.reads[Math.min(i++, opts.reads.length - 1)];
        return read();
      },
    },
  } as unknown as ElementalRuntime;
  return { rt, calls };
}

let logs: string[];
beforeEach(() => {
  logs = [];
  jest.spyOn(console, "log").mockImplementation((m: string) => void logs.push(m));
  jest.spyOn(console, "error").mockImplementation((m: string) => void logs.push(m));
});
afterEach(() => jest.restoreAllMocks());

describe("createDbWatch", () => {
  it("posts the alert (tagging Host) and the all-clear (quiet) to the event guild's staff channel, numbers only", async () => {
    const full = () => ({ ...health({ connections: 55 }) });
    const fine = () => ({ ...health() });
    const { rt } = runtime({ reads: [full, full, full, fine, fine, fine] });
    const posts: { channel: string; content: string; roles: string[] }[] = [];
    // Each read takes 20 ms; reads are a minute apart.
    let clock = at(0);
    const watch = createDbWatch(rt, {
      channelFor,
      now: () => (clock += 20),
      post: async (channel, content, roles) => void posts.push({ channel, content, roles }),
    });
    for (let n = 0; n < 6; n++) {
      await watch.tick();
      clock += 60_000;
    }
    expect(posts.map((p) => p.channel)).toEqual([STAFF_CH, STAFF_CH]);
    expect(posts[0].content).toMatch(new RegExp(`^<@&${HOST}> ⚠️`));
    expect(posts[0].roles).toEqual([HOST]);
    expect(posts[0].content).toContain("55 จาก 60");
    expect(posts[0].content).toContain("เชื่อมต่อ 55/60");
    expect(posts[1].content).toMatch(/^✅ .*3 นาที/);
    expect(posts[1].roles).toEqual([]);
    expect(logs.join("\n")).not.toMatch(/\d{17,}/);
  });

  it("before the migration, times a settings read instead and still sees the database go down", async () => {
    const missing = () => {
      throw new ElementalDbError(DB_WATCH_FN, "42883");
    };
    const { rt, calls } = runtime({ reads: [missing], refreshFails: true });
    const posts: string[] = [];
    const watch = createDbWatch(rt, { channelFor, post: async (_c, content) => void posts.push(content) });
    for (let n = 0; n < 3; n++) await watch.tick();
    expect(calls.filter((c) => c === "refresh").length).toBe(6);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toContain("ไม่ตอบมา 3 นาที");
    expect(logs.filter((l) => l.includes("not in the database yet"))).toHaveLength(1);
  });

  it("still finds the staff channel when settings can't be read in a long outage", async () => {
    const down = () => {
      throw new Error("timeout");
    };
    const { rt } = runtime({ reads: [down], settingsGetFails: true });
    const posts: { channel: string; content: string }[] = [];
    const watch = createDbWatch(rt, { channelFor, post: async (channel, content) => void posts.push({ channel, content }) });
    for (let n = 0; n < 3; n++) await watch.tick();
    expect(posts).toHaveLength(1);
    expect(posts[0].channel).toBe(STAFF_CH);
  });

  it("posts untagged when the guild has no Host role set", async () => {
    const down = () => {
      throw new Error("timeout");
    };
    const { rt } = runtime({ reads: [down] });
    const saved = SETTINGS[REAL];
    SETTINGS[REAL] = { ...saved, roles: {} };
    try {
      const posts: { content: string; roles: string[] }[] = [];
      const watch = createDbWatch(rt, { channelFor, post: async (_c, content, roles) => void posts.push({ content, roles }) });
      for (let n = 0; n < 3; n++) await watch.tick();
      expect(posts).toEqual([{ content: expect.stringMatching(/^⚠️/), roles: [] }]);
    } finally {
      SETTINGS[REAL] = saved;
    }
  });

  it("notes a Postgres restart once, without a tag", async () => {
    const before = () => health();
    const after = () => health({ started_at: "2026-12-05T10:05:00Z", saves: 3, save_ms: 900 });
    const { rt } = runtime({ reads: [before, after, after] });
    const posts: string[] = [];
    const watch = createDbWatch(rt, { channelFor, post: async (_c, content) => void posts.push(content) });
    for (let n = 0; n < 3; n++) await watch.tick();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatch(/^ℹ️/);
  });

  it("never throws when Discord refuses the post", async () => {
    const down = () => {
      throw new Error("timeout");
    };
    const { rt } = runtime({ reads: [down] });
    const watch = createDbWatch(rt, {
      channelFor,
      post: async () => {
        throw Object.assign(new Error("Missing Access"), { name: "DiscordAPIError" });
      },
    });
    for (let n = 0; n < 3; n++) await expect(watch.tick()).resolves.toBeUndefined();
    expect(logs.some((l) => l.includes("not posted (DiscordAPIError)"))).toBe(true);
  });
});

describe("startDbWatch", () => {
  it("is off with ELEMENTAL_DB_WATCH=off", () => {
    const base = {
      ELEMENTAL_GUILD_IDS: REAL,
      ELEMENTAL_DATABASE_URL: "postgres://elemental_bot:x@db.example.invalid:5432/postgres",
    };
    expect(parseElementalEnv({ ...base, ELEMENTAL_DB_WATCH: "off" }).dbWatch).toBe(false);
    expect(parseElementalEnv(base).dbWatch).toBeUndefined();
    const { rt, calls } = runtime({ reads: [() => health()] });
    (rt.env as { dbWatch?: false }).dbWatch = false;
    const stop = startDbWatch(rt, { channelFor });
    expect(calls).toEqual([]);
    expect(stop()).toBeUndefined();
  });
});
