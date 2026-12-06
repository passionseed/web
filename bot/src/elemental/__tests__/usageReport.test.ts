/**
 * @jest-environment node
 */
import { Routes } from "discord.js";

import { ElementalDbError } from "../api";
import { normalizeSettings, type ElementalRuntime, type ElementalSettings } from "../context";
import { USAGE_REPORT } from "../copy/usageReport";
import { createDbWatch, resetDbWatchAlerts } from "../dbWatch";
import { parseElementalEnv } from "../env";
import {
  BUCKETS,
  DEFAULT_UNTIL,
  USAGE_FN,
  bucketOf,
  bucketTimes,
  captionNumbers,
  chartTicks,
  createUsageReport,
  nextRunAt,
  niceScale,
  parseUsage,
  peakOf,
  renderUsageChart,
  reportOn,
  reportUntil,
  startUsageReport,
  windowOf,
  type ReportFile,
} from "../usageReport";

// Made-up snowflakes only.
const REAL = "100000000000000001";
const DRY = "100000000000000002";
const STAFF_CH = "700000000000000001";
const DRY_CH = "700000000000000002";
const SETTINGS: Record<string, ElementalSettings> = {
  [REAL]: normalizeSettings({ guild_id: REAL, edition: "elemental-2026", edition_kind: "event", channels: { mirror: STAFF_CH } }, REAL)!,
  [DRY]: normalizeSettings({ guild_id: DRY, edition: "elemental-dryrun", edition_kind: "rehearsal", channels: { mirror: DRY_CH } }, DRY)!,
};
const channelFor = (s: ElementalSettings) => s.channels.mirror ?? s.channels.reports ?? null;

/** Bangkok wall clock to epoch ms (UTC+7). */
const bkk = (day: string, time: string) => Date.parse(`${day}T${time}:00+07:00`);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The window the 5 Dec 22:00 report covers. */
const FROM = bkk("2026-12-04", "22:00");
const UNTIL = bkk("2026-12-05", "22:00");

const buckets = (over: Record<number, number> = {}) => Array.from({ length: BUCKETS }, (_, k) => over[k] ?? 0);
const usageRow = (over: Record<string, unknown> = {}) => ({
  from: "2026-12-04T15:00:00+00:00",
  until: "2026-12-05T15:00:00+00:00",
  buckets: buckets({ 0: 1, 91: 210, 92: 30 }),
  changes: "241",
  users: 56,
  boards: 20,
  ...over,
});

let logs: string[];
beforeEach(() => {
  logs = [];
  jest.spyOn(console, "log").mockImplementation((m: string) => void logs.push(m));
  jest.spyOn(console, "error").mockImplementation((m: string) => void logs.push(m));
  resetDbWatchAlerts();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("Bangkok time math", () => {
  it("runs at the next 22:00 Bangkok time, strictly after now", () => {
    expect(nextRunAt(bkk("2026-12-05", "13:17"))).toBe(bkk("2026-12-05", "22:00"));
    expect(new Date(nextRunAt(bkk("2026-12-05", "13:17"))).toISOString()).toBe("2026-12-05T15:00:00.000Z");
    expect(nextRunAt(bkk("2026-12-05", "22:00"))).toBe(bkk("2026-12-06", "22:00"));
    expect(nextRunAt(bkk("2026-12-05", "23:30"))).toBe(bkk("2026-12-06", "22:00"));
    // 01:00 Bangkok is still the previous UTC day.
    expect(nextRunAt(bkk("2026-12-06", "01:00"))).toBe(bkk("2026-12-06", "22:00"));
  });

  it("covers the 24 hours ending at the report time, 22:00 to 22:00", () => {
    expect(windowOf(UNTIL)).toEqual({ from: FROM, until: UNTIL });
    expect(new Date(windowOf(UNTIL).from).toISOString()).toBe("2026-12-04T15:00:00.000Z");
  });

  it("buckets an instant into the window's ten minutes, in Bangkok time", () => {
    expect(bucketOf(FROM, FROM)).toBe(0);
    expect(bucketOf(bkk("2026-12-05", "00:00"), FROM)).toBe(12);
    expect(bucketOf(bkk("2026-12-05", "13:17"), FROM)).toBe(91);
    expect(bucketOf(UNTIL - 1_000, FROM)).toBe(143);
    expect(bucketTimes(0, FROM)).toEqual({ day: "2026-12-04", from: "22:00", to: "22:10" });
    expect(bucketTimes(11, FROM)).toEqual({ day: "2026-12-04", from: "23:50", to: "00:00" });
    expect(bucketTimes(91, FROM)).toEqual({ day: "2026-12-05", from: "13:10", to: "13:20" });
    expect(bucketTimes(143, FROM)).toEqual({ day: "2026-12-05", from: "21:50", to: "22:00" });
  });

  it("labels the chart 22 to 22 every two hours, with midnight marked", () => {
    const { ticks, midnight } = chartTicks(FROM);
    expect(ticks.map((t) => t.label)).toEqual(["22", "00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22"]);
    expect(ticks[0].j).toBe(0);
    expect(ticks[1].j).toBe(12);
    expect(ticks.at(-1)?.j).toBe(144);
    expect(midnight).toEqual({ j: 12, day: "2026-12-05" });
  });
});

describe("parseUsage, peakOf, niceScale", () => {
  it("reads the function's jsonb, bigints as strings", () => {
    expect(parseUsage(usageRow())).toMatchObject({ changes: 241, users: 56, boards: 20 });
    expect(parseUsage(usageRow())?.buckets).toHaveLength(BUCKETS);
  });
  it("refuses the wrong shape", () => {
    expect(parseUsage(null)).toBeNull();
    expect(parseUsage(usageRow({ buckets: [1, 2, 3] }))).toBeNull();
    expect(parseUsage(usageRow({ buckets: buckets({ 3: -1 }) }))).toBeNull();
    expect(parseUsage(usageRow({ users: undefined }))).toBeNull();
  });
  it("finds the busiest ten minutes, the earliest on a tie", () => {
    expect(peakOf(buckets({ 5: 3, 91: 210, 100: 210 }))).toEqual({ k: 91, count: 210 });
    expect(peakOf(buckets())).toBeNull();
  });
  it("rounds the axis to 1, 2 or 5 steps", () => {
    expect(niceScale(210)).toEqual({ top: 300, step: 100 });
    expect(niceScale(7)).toEqual({ top: 8, step: 2 });
    expect(niceScale(0)).toEqual({ top: 4, step: 1 });
  });
});

describe("until and off", () => {
  it("prefers the env, then the schedule's last day, then Demo Day", () => {
    expect(reportUntil("2026-12-20", { "2026-12-12": {} })).toBe("2026-12-20");
    expect(reportUntil(undefined, { "2026-12-08": {}, "2026-12-12": {}, "2026-12-10": {} })).toBe("2026-12-12");
    expect(reportUntil(undefined, {})).toBe(DEFAULT_UNTIL);
    expect(reportUntil(undefined, null)).toBe("2026-12-12");
    expect(reportOn("2026-12-12", "2026-12-12")).toBe(true);
    expect(reportOn("2026-12-13", "2026-12-12")).toBe(false);
  });

  it("reads ELEMENTAL_USAGE_REPORT=off and a valid ELEMENTAL_USAGE_REPORT_UNTIL", () => {
    const base = { ELEMENTAL_GUILD_IDS: REAL, ELEMENTAL_DATABASE_URL: "postgresql://elemental_bot:x@localhost:5432/postgres" };
    expect(parseElementalEnv({ ...base, ELEMENTAL_USAGE_REPORT: "OFF" }).usageReport).toBe(false);
    expect(parseElementalEnv(base).usageReport).toBeUndefined();
    expect(parseElementalEnv({ ...base, ELEMENTAL_USAGE_REPORT_UNTIL: "2026-12-14" }).usageReportUntil).toBe("2026-12-14");
    expect(parseElementalEnv({ ...base, ELEMENTAL_USAGE_REPORT_UNTIL: "2026-02-30" }).usageReportUntil).toBeUndefined();
    expect(parseElementalEnv({ ...base, ELEMENTAL_USAGE_REPORT_UNTIL: "soon" }).usageReportUntil).toBeUndefined();
  });

  it("schedules nothing when off", () => {
    jest.useFakeTimers();
    const { rt } = runtime({});
    (rt.env as { usageReport?: false }).usageReport = false;
    const stop = startUsageReport(rt, { channelFor });
    expect(jest.getTimerCount()).toBe(0);
    expect(logs.join("\n")).toContain("usage report off");
    stop();
  });
});

describe("caption", () => {
  it("states the 24 hours plainly and gives the three numbers, Thai first, no em dash", () => {
    const text = USAGE_REPORT.caption(captionNumbers(FROM, UNTIL, parseUsage(usageRow())!, { count: 2, since: null }));
    expect(text).toContain("24 ชั่วโมงที่ผ่านมา");
    expect(text).toContain("ตั้งแต่ 22:00 น. 4 ธ.ค. ถึง 22:00 น. 5 ธ.ค.");
    expect(text).toContain("แก้บอร์ดรวม 241 ครั้ง");
    expect(text).toContain("56 คน ใน 20 บอร์ด");
    expect(text).toContain("13:10-13:20 น. 5 ธ.ค. แก้ 210 ครั้ง");
    expect(text).toContain("แจ้งเตือนฐานข้อมูล 2 ครั้ง");
    expect(text).not.toContain("นับตั้งแต่");
    expect(text).not.toMatch(/—/);
  });
  it("says when the alert count began after a restart, and handles a quiet window", () => {
    const quiet = parseUsage(usageRow({ buckets: buckets(), changes: 0, users: 0, boards: 0 }))!;
    const text = USAGE_REPORT.caption(captionNumbers(FROM, UNTIL, quiet, { count: 0, since: "10:15" }));
    expect(text).toContain("ไม่มีใครแก้บอร์ด");
    expect(text).toContain("นับตั้งแต่บอทเริ่มใหม่ 10:15");
    expect(text).not.toContain("ช่วงที่แน่นสุด");
  });
});

describe("renderUsageChart", () => {
  it("returns a PNG of the chart's size", () => {
    const png = renderUsageChart({ from: FROM, buckets: buckets({ 0: 1, 91: 210, 92: 30 }) });
    expect(png.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(560);
  });
  it("draws an empty window too", () => {
    expect(renderUsageChart({ from: FROM, buckets: buckets() }).length).toBeGreaterThan(1000);
  });
});

type RestPost = (...args: unknown[]) => Promise<unknown>;

function runtime(opts: { read?: () => unknown; dbWatch?: false; until?: string; eventDown?: boolean; restPost?: RestPost }) {
  const calls: unknown[][] = [];
  // eventDown: the event guild's settings can't be read, so the rehearsal guild is the fallback.
  const known = (id: string) => (opts.eventDown && id === REAL ? undefined : SETTINGS[id]);
  const rt = {
    env: {
      guildIds: [DRY, REAL],
      ...(opts.dbWatch === false ? { dbWatch: false } : {}),
      ...(opts.until ? { usageReportUntil: opts.until } : {}),
    },
    ...(opts.restPost ? { client: { rest: { post: opts.restPost } } } : {}),
    settings: {
      get: async (id: string) => {
        const s = known(id);
        if (!s) throw new Error("settings read failed");
        return s;
      },
      peek: (id: string) => known(id),
      refresh: async () => undefined,
    },
    api: {
      call: async (fn: string, ...args: unknown[]) => {
        calls.push([fn, ...args]);
        return (opts.read ?? (() => usageRow()))();
      },
    },
  } as unknown as ElementalRuntime;
  return { rt, calls };
}

type Sent = { channel: string; content: string; file: ReportFile | null; nonce: string };
const recorder = () => {
  const posts: Sent[] = [];
  return { posts, post: async (channel: string, content: string, file: ReportFile | null, nonce: string) => void posts.push({ channel, content, file, nonce }) };
};
const fakePng = () => Buffer.from("png");

describe("createUsageReport", () => {
  it("posts the event edition's numbers and chart for the 24 hours to the event guild's staff channel", async () => {
    const { rt, calls } = runtime({});
    const { posts, post } = recorder();
    const render = jest.fn(fakePng);
    const report = createUsageReport(rt, { channelFor, post, render, now: () => bkk("2026-12-05", "08:00") });
    expect(await report.run(UNTIL)).toBe("posted");
    // The window's end goes to the database as an instant.
    expect(calls).toEqual([[USAGE_FN, "elemental-2026", "2026-12-05T15:00:00.000Z"]]);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ channel: STAFF_CH, nonce: "usage-20261205" });
    expect(posts[0].file).toMatchObject({ name: "usage-2026-12-05.png" });
    expect(render).toHaveBeenCalledWith(expect.objectContaining({ from: FROM }));
    // Counting began at 08:00, inside the window, after the bot started.
    expect(posts[0].content).toContain("นับตั้งแต่บอทเริ่มใหม่ 08:00");
    expect(logs.join("\n")).toContain("changes 241, users 56, boards 20, peak 13:10 210");
  });

  it("counts the watchdog's alerts posted in the 24 hours, across midnight", async () => {
    const { rt } = runtime({});
    const { posts, post } = recorder();
    const sample = { connections: 59, max_connections: 60, active: 1, stuck: 0, lock_waits: 0, saves: null, save_ms: null, biggest_board_kb: 1, started_at: "x" };
    // One alert each just before 21:00 on 4 Dec (before the window), before 23:00 on 4 Dec, and at 13:18 on 5 Dec.
    for (const [day, time] of [
      ["2026-12-04", "20:56"],
      ["2026-12-04", "22:56"],
      ["2026-12-05", "13:15"],
    ]) {
      let clock = bkk(day, time);
      const watch = createDbWatch({ ...rt, api: { call: async () => sample } } as unknown as ElementalRuntime, {
        channelFor,
        now: () => (clock += 60_000),
        post: async () => undefined,
      });
      for (let i = 0; i < 3; i++) await watch.tick();
    }
    const report = createUsageReport(rt, { channelFor, post, render: fakePng, now: () => bkk("2026-12-04", "09:00") });
    await report.run(UNTIL);
    expect(posts[0].content).toContain("แจ้งเตือนฐานข้อมูล 2 ครั้ง");
    expect(posts[0].content).not.toContain("นับตั้งแต่");
  });

  it("leaves out the alert line when the watchdog is off", async () => {
    const { rt } = runtime({ dbWatch: false });
    const { posts, post } = recorder();
    await createUsageReport(rt, { channelFor, post, render: fakePng }).run(UNTIL);
    expect(posts[0].content).not.toContain("ฐานข้อมูล");
  });

  it("skips quietly while the function is missing, logging it once", async () => {
    const { rt } = runtime({
      read: () => {
        throw new ElementalDbError(USAGE_FN, "42883");
      },
    });
    const { posts, post } = recorder();
    const report = createUsageReport(rt, { channelFor, post, render: fakePng });
    expect(await report.run(UNTIL)).toBe("skipped");
    expect(await report.run(bkk("2026-12-06", "22:00"))).toBe("skipped");
    expect(posts).toHaveLength(0);
    expect(logs.filter((l) => l.includes("not in the database yet"))).toHaveLength(1);
  });

  it("stops after the last day, and never throws on a failed read, post or chart", async () => {
    const { posts, post } = recorder();
    expect(await createUsageReport(runtime({}).rt, { channelFor, post, render: fakePng }).run(bkk("2026-12-13", "22:00"))).toBe("ended");
    const broken = runtime({
      read: () => {
        throw new ElementalDbError(USAGE_FN, "57014");
      },
    });
    expect(await createUsageReport(broken.rt, { channelFor, post, render: fakePng }).run(UNTIL)).toBe("failed");
    const failingPost = async () => {
      throw new Error("discord down");
    };
    expect(await createUsageReport(runtime({}).rt, { channelFor, post: failingPost, render: fakePng }).run(UNTIL)).toBe("failed");
    // A chart that fails still posts the numbers.
    const noChart = () => {
      throw new Error("canvas");
    };
    expect(await createUsageReport(runtime({}).rt, { channelFor, post, render: noChart }).run(UNTIL)).toBe("posted");
    expect(posts[0].file).toBeNull();
    expect(posts).toHaveLength(1);
    // Logs are numbers only: no names, ids or channel ids.
    expect(logs.join("\n")).not.toMatch(/\d{17,20}/);
  });

  it("ends only on the env's or an event guild's last day; a fallback guild past its last day skips", async () => {
    const { posts, post } = recorder();
    const late = bkk("2026-12-13", "22:00");
    // The event guild can't be read, so the rehearsal guild (no schedule: Demo Day) is the fallback.
    expect(await createUsageReport(runtime({ eventDown: true }).rt, { channelFor, post, render: fakePng }).run(late)).toBe("skipped");
    expect(logs.join("\n")).toContain("on a non-event guild");
    // The env's last day is final whichever guild is picked.
    expect(await createUsageReport(runtime({ eventDown: true, until: "2026-12-10" }).rt, { channelFor, post, render: fakePng }).run(late)).toBe("ended");
    // So is the event guild's.
    expect(await createUsageReport(runtime({}).rt, { channelFor, post, render: fakePng }).run(late)).toBe("ended");
    expect(posts).toHaveLength(0);
  });

  it("posts through Discord's REST with no pings, the nonce and the PNG", async () => {
    const restPost = jest.fn(async (..._args: unknown[]) => ({}));
    const { rt } = runtime({ restPost });
    expect(await createUsageReport(rt, { channelFor, now: () => bkk("2026-12-04", "09:00") }).run(UNTIL)).toBe("posted");
    expect(restPost).toHaveBeenCalledTimes(1);
    const [route, req] = restPost.mock.calls[0] as unknown as [
      string,
      { body: Record<string, unknown>; files: { name: string; data: Buffer; contentType: string }[] },
    ];
    expect(route).toBe(Routes.channelMessages(STAFF_CH));
    expect(req.body.allowed_mentions).toEqual({ parse: [] });
    expect(req.body).toMatchObject({ nonce: "usage-20261205", enforce_nonce: true, attachments: [{ id: 0, filename: "usage-2026-12-05.png" }] });
    expect(String(req.body.content)).toContain("ตั้งแต่ 22:00 น. 4 ธ.ค. ถึง 22:00 น. 5 ธ.ค.");
    expect(req.files[0]).toMatchObject({ name: "usage-2026-12-05.png", contentType: "image/png" });
    expect(req.files[0].data.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
  });
});

describe("startUsageReport", () => {
  it("posts once at 22:00 Bangkok time and again the next day, and a restart never re-posts", async () => {
    jest.useFakeTimers({ now: bkk("2026-12-05", "21:59") });
    const { rt } = runtime({});
    const { posts, post } = recorder();
    const stop = startUsageReport(rt, { channelFor, post, render: fakePng });
    await jest.advanceTimersByTimeAsync(59_000);
    expect(posts).toHaveLength(0);
    await jest.advanceTimersByTimeAsync(1_000);
    expect(posts.map((p) => p.nonce)).toEqual(["usage-20261205"]);
    await jest.advanceTimersByTimeAsync(60 * 60_000);
    expect(posts).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(23 * 60 * 60_000);
    expect(posts.map((p) => p.nonce)).toEqual(["usage-20261205", "usage-20261206"]);
    stop();

    // The bot restarts at 22:00:30 on 6 Dec: nothing now, the next post is 7 Dec.
    jest.setSystemTime(bkk("2026-12-06", "22:00") + 30_000);
    const again = startUsageReport(rt, { channelFor, post, render: fakePng });
    await jest.advanceTimersByTimeAsync(10 * 60_000);
    expect(posts).toHaveLength(2);
    await jest.advanceTimersByTimeAsync(24 * 60 * 60_000);
    expect(posts.map((p) => p.nonce).at(-1)).toBe("usage-20261207");
    again();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("reports the 24 hours ending at the scheduled 22:00 when the timer wakes late", async () => {
    jest.useFakeTimers({ now: bkk("2026-12-05", "21:59") });
    let skew = 0;
    const now = () => Date.now() + skew;
    const { rt, calls } = runtime({});
    const { posts, post } = recorder();
    const stop = startUsageReport(rt, { channelFor, post, render: fakePng, now });
    skew = 90 * 60_000; // the 22:00 timer wakes at 23:30
    await jest.advanceTimersByTimeAsync(60_000);
    expect(posts.map((p) => p.nonce)).toEqual(["usage-20261205"]);
    expect(calls.at(-1)).toEqual([USAGE_FN, "elemental-2026", "2026-12-05T15:00:00.000Z"]);
    await jest.advanceTimersByTimeAsync(24 * 60 * 60_000);
    expect(posts.map((p) => p.nonce)).toEqual(["usage-20261205", "usage-20261206"]);
    stop();
  });

  it("skips a night whose timer wakes after midnight, and posts the next night once", async () => {
    jest.useFakeTimers({ now: bkk("2026-12-05", "21:59") });
    let skew = 0;
    const now = () => Date.now() + skew;
    const { rt, calls } = runtime({});
    const { posts, post } = recorder();
    const stop = startUsageReport(rt, { channelFor, post, render: fakePng, now });
    skew = 150 * 60_000; // the host slept: the 22:00 timer wakes at 00:30 on 6 Dec
    await jest.advanceTimersByTimeAsync(60_000);
    expect(posts).toHaveLength(0);
    expect(calls).toHaveLength(0);
    expect(logs.join("\n")).toContain("2026-12-05 not posted (timer woke 150 min late)");
    expect(jest.getTimerCount()).toBe(1);
    // 6 Dec 22:00 (00:30 + 21:30): one post for 6 Dec, never a second.
    await jest.advanceTimersByTimeAsync(21.5 * 60 * 60_000);
    expect(posts.map((p) => p.nonce)).toEqual(["usage-20261206"]);
    expect(calls.at(-1)).toEqual([USAGE_FN, "elemental-2026", "2026-12-06T15:00:00.000Z"]);
    await jest.advanceTimersByTimeAsync(2 * 60 * 60_000);
    expect(posts).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(22 * 60 * 60_000);
    expect(posts.map((p) => p.nonce)).toEqual(["usage-20261206", "usage-20261207"]);
    stop();
  });

  it("keeps re-arming when only a fallback guild says the last day has passed", async () => {
    jest.useFakeTimers({ now: bkk("2026-12-13", "21:00") });
    const { rt } = runtime({ eventDown: true });
    const { posts, post } = recorder();
    const stop = startUsageReport(rt, { channelFor, post, render: fakePng });
    await jest.advanceTimersByTimeAsync(2 * 60 * 60_000);
    expect(posts).toHaveLength(0);
    expect(jest.getTimerCount()).toBe(1);
    expect(logs.join("\n")).not.toContain("ended");
    stop();
  });

  it("stops re-arming once the last day has passed", async () => {
    jest.useFakeTimers({ now: bkk("2026-12-12", "21:00") });
    const { rt } = runtime({});
    const { posts, post } = recorder();
    const stop = startUsageReport(rt, { channelFor, post, render: fakePng });
    await jest.advanceTimersByTimeAsync(2 * 60 * 60_000);
    expect(posts).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(24 * 60 * 60_000);
    expect(posts).toHaveLength(1);
    expect(jest.getTimerCount()).toBe(0);
    expect(logs.join("\n")).toContain("ended (last day 2026-12-12)");
    stop();
  });
});
