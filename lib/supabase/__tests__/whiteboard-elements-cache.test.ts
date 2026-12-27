/**
 * Tests for the board elements cache in loadWhiteboardElements (elemental-boards.ts):
 * - a board's elements are read again only when its updated_at changed
 * - within RECHECK_MS a cached board costs no query at all
 * - boards without updated_at are never cached; missing boards are left out
 * - concurrent loads of the same board share one read
 */

type Query = { columns: string; ids: string[] };
const queries: Query[] = [];
let rows: { id: string; updated_at?: string; elements: unknown }[] = [];

function fakeDb() {
  return {
    from() {
      const q: Query = { columns: "", ids: [] };
      const chain: Record<string, unknown> = {};
      chain.select = (columns: string) => {
        q.columns = columns;
        return chain;
      };
      chain.in = (_col: string, ids: string[]) => {
        q.ids = ids;
        queries.push(q);
        return chain;
      };
      chain.then = (resolve: (v: unknown) => void) =>
        resolve({ data: rows.filter((r) => q.ids.includes(r.id)).map((r) => ({ ...r })), error: null });
      return chain;
    },
  };
}

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => fakeDb() }));
jest.mock("server-only", () => ({}));

import { loadWhiteboardElements, resetWhiteboardElementsCache, type Db } from "../elemental-boards";

const db = fakeDb() as unknown as Db;
const elementReads = () => queries.filter((q) => q.columns.includes("elements"));
const versionChecks = () => queries.filter((q) => !q.columns.includes("elements"));
let clock = 1_000_000;

beforeEach(() => {
  resetWhiteboardElementsCache();
  queries.length = 0;
  clock = 1_000_000;
  jest.spyOn(Date, "now").mockImplementation(() => clock);
  rows = [
    { id: "a", updated_at: "t1", elements: [{ id: "a1" }] },
    { id: "b", updated_at: "t1", elements: [{ id: "b1" }] },
  ];
});

afterEach(() => jest.restoreAllMocks());

it("reads each board once, then serves it from the cache without a query", async () => {
  const first = await loadWhiteboardElements(db, ["a", "b"]);
  expect(first.get("a")).toEqual([{ id: "a1" }]);
  expect(elementReads()).toHaveLength(1);

  queries.length = 0;
  clock += 5_000;
  const second = await loadWhiteboardElements(db, ["a", "b"]);
  expect(second.get("b")).toEqual([{ id: "b1" }]);
  expect(queries).toHaveLength(0);
});

it("after the recheck window, only checks updated_at when nothing changed", async () => {
  await loadWhiteboardElements(db, ["a", "b"]);
  queries.length = 0;
  clock += 11_000;
  await loadWhiteboardElements(db, ["a", "b"]);
  expect(versionChecks()).toHaveLength(1);
  expect(versionChecks()[0].columns).toBe("id, updated_at");
  expect(elementReads()).toHaveLength(0);
});

it("reads a board again when its updated_at changed, and only that board", async () => {
  await loadWhiteboardElements(db, ["a", "b"]);
  rows[0] = { id: "a", updated_at: "t2", elements: [{ id: "a2" }] };
  queries.length = 0;
  clock += 11_000;
  const out = await loadWhiteboardElements(db, ["a", "b"]);
  expect(out.get("a")).toEqual([{ id: "a2" }]);
  expect(out.get("b")).toEqual([{ id: "b1" }]);
  expect(elementReads().map((q) => q.ids)).toEqual([["a"]]);
});

it("reads in full again after the max age even when updated_at did not change", async () => {
  await loadWhiteboardElements(db, ["a"]);
  queries.length = 0;
  clock += 6 * 60_000;
  await loadWhiteboardElements(db, ["a"]);
  expect(elementReads()).toHaveLength(1);
});

it("never caches a board without updated_at", async () => {
  rows = [{ id: "a", elements: [{ id: "a1" }] }];
  await loadWhiteboardElements(db, ["a"]);
  queries.length = 0;
  const out = await loadWhiteboardElements(db, ["a"]);
  expect(out.get("a")).toEqual([{ id: "a1" }]);
  expect(elementReads()).toHaveLength(1);
});

it("leaves out boards that do not exist, including ones deleted since they were cached", async () => {
  const out = await loadWhiteboardElements(db, ["a", "missing"]);
  expect([...out.keys()]).toEqual(["a"]);
  rows = rows.filter((r) => r.id !== "a");
  clock += 11_000;
  expect((await loadWhiteboardElements(db, ["a"])).has("a")).toBe(false);
});

it("shares one read between concurrent loads of the same board", async () => {
  const [one, two] = await Promise.all([loadWhiteboardElements(db, ["a"]), loadWhiteboardElements(db, ["a"])]);
  expect(one.get("a")).toEqual([{ id: "a1" }]);
  expect(two.get("a")).toEqual([{ id: "a1" }]);
  expect(elementReads()).toHaveLength(1);
});

it("reads large sets in small batches", async () => {
  rows = Array.from({ length: 25 }, (_, i) => ({ id: `b${i}`, updated_at: "t1", elements: [] }));
  const out = await loadWhiteboardElements(
    db,
    rows.map((r) => r.id),
  );
  expect(out.size).toBe(25);
  expect(elementReads().map((q) => q.ids.length)).toEqual([10, 10, 5]);
});
