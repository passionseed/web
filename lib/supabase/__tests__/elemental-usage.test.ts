/**
 * The usage loader calls only the two aggregate RPCs, with the edition and
 * the 4 Dec start, and turns a missing function into "needs db push".
 */

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => ({ rpc: jest.fn() }) }));

import { DB_HEALTH_RPC, isMissingFunction, loadElementalUsage, USAGE_RPC } from "../elemental-usage";

type Reply = { data: unknown; error: { code?: string; message?: string } | null } | Error;

function fakeDb(replies: Record<string, Reply>) {
  const calls: { fn: string; args: unknown }[] = [];
  return {
    calls,
    db: {
      rpc(fn: string, args?: unknown) {
        calls.push({ fn, args });
        const r = replies[fn];
        return r instanceof Error ? Promise.reject(r) : Promise.resolve(r ?? { data: null, error: null });
      },
    } as never,
  };
}

const USAGE = {
  today: "2026-12-05",
  live: { editors_10m: 2, teams_10m: 1, buckets_today: [1, 0] },
  teams: [{ team_id: "a", slot: 1, element: "air", team_size: 3, edits_today: 1, edits_24h: 1, editors_24h: 1, last_edit_at: null, days_7: [0, 0, 0, 0, 0, 0, 1] }],
  history: [{ day: "2026-12-05", edits: 1, active_teams: 1, editors: 1, live_teams: 1 }],
};
const HEALTH = { connections: 20, max_connections: 100, active: 1, stuck: 0, lock_waits: 0, started_at: "2026-12-05T00:00:00Z" };
const NOW = new Date("2026-12-05T14:00:00Z");

function clock(...ticks: number[]) {
  return () => ticks.shift() ?? 0;
}

beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

describe("loadElementalUsage", () => {
  it("calls the two RPCs with the edition, 4 Dec and now, and times the health read", async () => {
    const { db, calls } = fakeDb({
      [USAGE_RPC]: { data: USAGE, error: null },
      [DB_HEALTH_RPC]: { data: HEALTH, error: null },
    });
    const r = await loadElementalUsage("elemental-2026", NOW, db, clock(100, 340));
    expect(calls).toEqual([
      { fn: "elemental_admin_usage", args: { p_edition: "elemental-2026", p_from: "2026-12-04", p_now: "2026-12-05T14:00:00.000Z" } },
      { fn: "elemental_admin_db_health", args: undefined },
    ]);
    expect(r.usage.status).toBe("ok");
    if (r.usage.status === "ok") expect(r.usage.snapshot.teams[0]).toMatchObject({ slot: 1, element: "air" });
    expect(r.health).toEqual({ status: "ok", health: expect.objectContaining({ connections: 20, readMs: 240 }) });
  });

  it("says needs db push when the functions are missing, without throwing", async () => {
    const { db } = fakeDb({
      [USAGE_RPC]: { data: null, error: { code: "PGRST202", message: "Could not find the function public.elemental_admin_usage" } },
      [DB_HEALTH_RPC]: { data: null, error: { code: "42883", message: "function public.elemental_admin_db_health() does not exist" } },
    });
    const r = await loadElementalUsage("elemental-2026", NOW, db, clock());
    expect(r).toEqual({ usage: { status: "needs_migration" }, health: { status: "needs_migration" } });
  });

  it("fails each read on its own", async () => {
    const { db } = fakeDb({
      [USAGE_RPC]: { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } },
      [DB_HEALTH_RPC]: { data: HEALTH, error: null },
    });
    const r = await loadElementalUsage("elemental-2026", NOW, db, clock(0, 50));
    expect(r.usage).toEqual({ status: "failed" });
    expect(r.health.status).toBe("ok");
  });

  it("treats a thrown call or an odd shape as failed", async () => {
    const { db } = fakeDb({ [USAGE_RPC]: { data: { nope: true }, error: null }, [DB_HEALTH_RPC]: new Error("network") });
    const r = await loadElementalUsage("elemental-2026", NOW, db, clock(0, 4_000));
    expect(r.usage).toEqual({ status: "failed" });
    expect(r.health).toEqual({ status: "failed", readMs: 4_000 });
  });
});

describe("isMissingFunction", () => {
  it("knows Postgres and PostgREST's missing-function errors only", () => {
    expect(isMissingFunction({ code: "42883" })).toBe(true);
    expect(isMissingFunction({ code: "PGRST202" })).toBe(true);
    expect(isMissingFunction({ message: "Could not find the function public.x" })).toBe(true);
    expect(isMissingFunction({ code: "57014", message: "timeout" })).toBe(false);
    expect(isMissingFunction(null)).toBe(false);
  });
});
