/**
 * @jest-environment node
 */
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { ElementalError } from "../api";
import { normalizeSettings, type ElementalRuntime, type ElementalSettings } from "../context";
import { parseElementalEnv } from "../env";
import { setMemberRolesPortFactory } from "../staffcheck";
import {
  CANDIDATES_FN,
  SYNC_FN,
  WEB_SYNC_CLOSES_AT,
  WEB_SYNC_INTERVAL_MS,
  runWebTeamSync,
  slotsByElement,
  startWebTeamSync,
  summaryLine,
  webSyncOpen,
  type WebSyncResult,
} from "../webTeamSync";

// Made-up snowflakes only.
const REAL = "100000000000000001";
const DRY = "100000000000000002";
const ROLE = { host: "300000000000000001", mentor: "300000000000000003", paid: "300000000000000006" };
const user = (n: number) => `2000000000000${String(n).padStart(5, "0")}`;
const SETTINGS: Record<string, ElementalSettings> = {
  [REAL]: normalizeSettings({ guild_id: REAL, edition: "elemental-2026", edition_kind: "event", roles: ROLE }, REAL)!,
  [DRY]: normalizeSettings({ guild_id: DRY, edition: "elemental-dryrun", edition_kind: "rehearsal", roles: ROLE }, DRY)!,
};

const RESULT: WebSyncResult = {
  state: "ok",
  members: { new: 2, existing: 10 },
  staff_skipped: 1,
  joined: 3,
  left: 1,
  renamed: 1,
  bad_name: 0,
  teams: { new: 1, existing: 8 },
  balanced: 1,
};

function runtime(opts: { candidates?: string[]; roles?: Record<string, string[]>; rolesFail?: boolean; result?: WebSyncResult; webTeamSync?: false } = {}) {
  const calls: { fn: string; args: unknown[] }[] = [];
  const rt = {
    env: { guildIds: [REAL, DRY], ...(opts.webTeamSync === false ? { webTeamSync: false } : {}) },
    settings: { get: async (id: string) => SETTINGS[id] ?? null },
    api: {
      rows: async (fn: string, ...args: unknown[]) => {
        calls.push({ fn, args });
        return (opts.candidates ?? []).map((discord_user_id) => ({ discord_user_id }));
      },
      call: async (fn: string, ...args: unknown[]) => {
        calls.push({ fn, args });
        return opts.result ?? RESULT;
      },
    },
  } as unknown as ElementalRuntime;
  setMemberRolesPortFactory(rt, () => ({
    roles: async (id: string) => {
      if (opts.rolesFail) throw Object.assign(new Error("Missing Access"), { status: 403 });
      return opts.roles?.[id] ?? [ROLE.paid];
    },
  }));
  return { rt, calls };
}

let logs: string[];
beforeEach(() => {
  logs = [];
  for (const level of ["log", "warn", "error"] as const) {
    jest.spyOn(console, level).mockImplementation((...a: unknown[]) => void logs.push(a.join(" ")));
  }
});
afterEach(() => jest.restoreAllMocks());

describe("web team sync", () => {
  test("stops when web team changes close (ELEMENTAL.teamChangeClosesAt)", () => {
    expect(Date.parse(WEB_SYNC_CLOSES_AT)).toBe(Date.parse(ELEMENTAL.teamChangeClosesAt));
    expect(webSyncOpen(Date.parse("2026-12-06T23:59:58+07:00"))).toBe(true);
    expect(webSyncOpen(Date.parse("2026-12-06T23:59:59+07:00"))).toBe(false);
    expect(WEB_SYNC_INTERVAL_MS).toBe(30 * 60_000);
  });

  test("ELEMENTAL_WEB_SYNC=off switches it off; anything else leaves it on", () => {
    const base = { ELEMENTAL_GUILD_IDS: REAL, ELEMENTAL_DATABASE_URL: "postgres://elemental_bot:x@db.example.invalid:5432/postgres" };
    expect(parseElementalEnv({ ...base, ELEMENTAL_WEB_SYNC: "off" }).webTeamSync).toBe(false);
    expect(parseElementalEnv({ ...base, ELEMENTAL_WEB_SYNC: "OFF" }).webTeamSync).toBe(false);
    expect(parseElementalEnv(base).webTeamSync).toBeUndefined();
  });

  test("passes the staff among the candidates and the slots per element; skips the rehearsal server", async () => {
    const { rt, calls } = runtime({ candidates: [user(1), user(2), user(3)], roles: { [user(2)]: [ROLE.mentor] } });
    const sweep = jest.fn(async () => 0);
    const out = await runWebTeamSync(rt, sweep);
    expect(out).toHaveLength(1);
    expect(calls.map((c) => c.fn)).toEqual([CANDIDATES_FN, SYNC_FN]);
    const sync = calls[1];
    expect(sync.args[0]).toBe(REAL);
    expect(sync.args[1]).toEqual([user(2)]);
    expect(JSON.parse(String(sync.args[2]))).toEqual(slotsByElement());
    expect(Object.keys(slotsByElement())).toEqual(["water", "earth", "air", "fire", "aether"]);
    expect(sweep).toHaveBeenCalledTimes(1);
  });

  test("logs one line of counts, never an id", async () => {
    const { rt } = runtime({ candidates: [user(1)] });
    await runWebTeamSync(rt, async () => 0);
    expect(logs).toEqual([summaryLine(RESULT)]);
    expect(logs[0]).toContain("3 joined, 1 left, 1 renamed");
    expect(logs[0]).toContain("teams 1 new (1 balanced)");
    expect(logs.join("\n")).not.toMatch(/\d{17,20}/);
  });

  test("no change: no sweep", async () => {
    const { rt } = runtime({ result: { state: "ok", members: { existing: 4 }, teams: { existing: 2 }, joined: 0, left: 0, renamed: 0 } });
    const sweep = jest.fn(async () => 0);
    await runWebTeamSync(rt, sweep);
    expect(sweep).not.toHaveBeenCalled();
  });

  test("when roles cannot be read the run is skipped: nobody is added unchecked", async () => {
    const { rt, calls } = runtime({ candidates: [user(1)], rolesFail: true });
    const out = await runWebTeamSync(rt, async () => 0);
    expect(out).toEqual([]);
    expect(calls.map((c) => c.fn)).toEqual([CANDIDATES_FN]);
    expect(logs.some((l) => l.includes("web team sync skipped this run (roles_unavailable)"))).toBe(true);
  });

  test("a database refusal is logged by code and the run goes on", async () => {
    const { rt } = runtime();
    rt.api.call = async () => {
      throw new ElementalError("busy");
    };
    await expect(runWebTeamSync(rt, async () => 0)).resolves.toEqual([]);
    expect(logs).toEqual(["[elemental] web team sync skipped this run (busy)"]);
  });

  describe("the timer", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test("runs once on start, every 30 minutes, and stops itself at the cutoff", async () => {
      const { rt, calls } = runtime();
      let clock = Date.parse("2026-12-06T23:00:00+07:00");
      const stop = startWebTeamSync(rt, { now: () => clock });
      await jest.advanceTimersByTimeAsync(0);
      expect(calls.filter((c) => c.fn === SYNC_FN)).toHaveLength(1);
      clock += WEB_SYNC_INTERVAL_MS;
      await jest.advanceTimersByTimeAsync(WEB_SYNC_INTERVAL_MS);
      expect(calls.filter((c) => c.fn === SYNC_FN)).toHaveLength(2);
      clock += WEB_SYNC_INTERVAL_MS; // 00:00: closed
      await jest.advanceTimersByTimeAsync(WEB_SYNC_INTERVAL_MS);
      clock += WEB_SYNC_INTERVAL_MS;
      await jest.advanceTimersByTimeAsync(WEB_SYNC_INTERVAL_MS * 3);
      expect(calls.filter((c) => c.fn === SYNC_FN)).toHaveLength(2);
      expect(logs).toContain("[elemental] web team sync stopped: web team changes are closed");
      expect(jest.getTimerCount()).toBe(0);
      void stop();
    });

    test("never starts after the cutoff or when switched off", async () => {
      const late = runtime();
      startWebTeamSync(late.rt, { now: () => Date.parse("2026-12-07T00:00:01+07:00") });
      const off = runtime({ webTeamSync: false });
      startWebTeamSync(off.rt, { now: () => Date.parse("2026-12-05T08:00:00+07:00") });
      await jest.advanceTimersByTimeAsync(WEB_SYNC_INTERVAL_MS * 2);
      expect(late.calls).toEqual([]);
      expect(off.calls).toEqual([]);
      expect(jest.getTimerCount()).toBe(0);
    });
  });
});
