/**
 * @jest-environment node
 */
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

import { createAdminClient } from "@/utils/supabase/admin";

import { listElementalFunnelRows } from "../elemental-funnel";

/** Like production PostgREST: whatever range is asked for, at most 1000 rows come back. */
const SERVER_MAX_ROWS = 1000;

function fakeDb(total: number) {
  const ranges: [number, number][] = [];
  const filters: string[] = [];
  const rows = Array.from({ length: total }, (_, i) => ({
    event_data: { sid: `s${i}`, step: "landing" },
    created_at: new Date(Date.UTC(2026, 10, 29) - i * 1000).toISOString(),
  }));
  const from = () => {
    let range: [number, number] = [0, Infinity];
    const q = {
      select: () => q,
      eq: (col: string) => (filters.push(`eq ${col}`), q),
      in: (col: string) => (filters.push(`in ${col}`), q),
      gte: (col: string) => (filters.push(`gte ${col}`), q),
      lte: (col: string) => (filters.push(`lte ${col}`), q),
      order: () => q,
      range: (a: number, b: number) => ((range = [a, b]), ranges.push([a, b]), q),
      then: (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) =>
        Promise.resolve({ data: rows.slice(range[0], Math.min(range[1] + 1, range[0] + SERVER_MAX_ROWS)), error: null }).then(ok, fail),
    };
    return q;
  };
  (createAdminClient as jest.Mock).mockReturnValue({ from });
  return { ranges, filters };
}

describe("listElementalFunnelRows", () => {
  it("reads every row, a page at a time, not only the first 1000", async () => {
    const { ranges, filters } = fakeDb(3839);
    const rows = await listElementalFunnelRows("2026-10-30T00:00:00Z");
    expect(rows).toHaveLength(3839);
    expect(new Set(rows.map((r) => (r.event_data as { sid: string }).sid)).size).toBe(3839);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
      [3000, 3999],
    ]);
    // Cut against a fixed end time, so the pages stay put while new events come in.
    expect(filters).toContain("lte created_at");
  });

  it("asks once more when the last page is exactly full, then stops", async () => {
    const { ranges } = fakeDb(2000);
    expect(await listElementalFunnelRows("2026-10-30T00:00:00Z")).toHaveLength(2000);
    expect(ranges).toHaveLength(3);
  });

  it("stops at maxRows", async () => {
    const { ranges } = fakeDb(5000);
    expect(await listElementalFunnelRows("2026-10-30T00:00:00Z", 2500)).toHaveLength(2500);
    expect(ranges.at(-1)).toEqual([2000, 2499]);
  });
});
