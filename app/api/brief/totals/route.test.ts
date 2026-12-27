/** @jest-environment node */
import { GET } from "./route";
import { createAdminClient } from "@/utils/supabase/admin";
import { SHIFT_COHORTS } from "@/lib/content/shift-cohort";

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

const TOKEN = "t".repeat(40);
const calls: { table: string; select: string; filters: unknown[][] }[] = [];

// A query builder that records what was asked and answers with a count only.
function fakeDb(counts: { shiftHigh: number; paidByCohort: Record<string, number> }, fail = false) {
  return {
    from(table: string) {
      const call = { table, select: "", filters: [] as unknown[][] };
      calls.push(call);
      const q = {
        select(cols: string) { call.select = cols; return q; },
        or(...a: unknown[]) { call.filters.push(["or", ...a]); return q; },
        eq(...a: unknown[]) { call.filters.push(["eq", ...a]); return q; },
        not(...a: unknown[]) { call.filters.push(["not", ...a]); return q; },
        then(resolve: (v: unknown) => void) {
          if (fail) return resolve({ count: null, error: { message: "down" } });
          const cohort = call.filters.find((f) => f[0] === "eq")?.[2] as string | undefined;
          resolve({ count: table === "shift_high_interest" ? counts.shiftHigh : counts.paidByCohort[cohort ?? ""] ?? 0, error: null });
        },
      };
      return q;
    },
  };
}

const get = (auth?: string) =>
  GET(new Request("http://localhost/api/brief/totals", { headers: auth ? { authorization: auth } : {} }));

beforeEach(() => {
  calls.length = 0;
  process.env.BRIEF_TOTALS_TOKEN = TOKEN;
  (createAdminClient as jest.Mock).mockReturnValue(fakeDb({ shiftHigh: 3, paidByCohort: { "SHIFT[3]": 10 } }));
});
afterAll(() => { delete process.env.BRIEF_TOTALS_TOKEN; });

test("answers with totals only for the right token", async () => {
  const res = await get(`Bearer ${TOKEN}`);
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  const body = await res.json();
  expect(Object.keys(body).sort()).toEqual(["readAt", "shift", "shiftHighIn"]);
  expect(body.shiftHighIn).toBe(3);
  expect(body.shift).toHaveLength(SHIFT_COHORTS.length);
  expect(body.shift.find((s: { name: string }) => s.name === "SHIFT[3]").paid).toBe(10);
  for (const s of body.shift) expect(Object.keys(s).sort()).toEqual(["name", "paid", "round", "startDate"]);
});

test("counts SHIFT High students marked paid or free plus undeclined winners' form sign-ups, and SHIFT applications with a payment", async () => {
  await get(`Bearer ${TOKEN}`);
  const high = calls.find((c) => c.table === "shift_high_interest")!;
  expect(high.filters).toEqual([["or", "status.in.(paid,free),and(form_name.eq.winner,status.neq.declined)"]]);
  const shift = calls.filter((c) => c.table === "shift_applications");
  expect(shift).toHaveLength(SHIFT_COHORTS.length);
  for (const c of shift) expect(c.filters).toContainEqual(["not", "paid_at", "is", null]);
  // Never reads a column with personal data: only the row id, for counting.
  for (const c of calls) expect(c.select).toBe("id");
});

test("refuses a missing or wrong token", async () => {
  expect((await get()).status).toBe(401);
  expect((await get("Bearer wrong")).status).toBe(401);
  expect((await get(`Basic ${TOKEN}`)).status).toBe(401);
  expect(calls).toHaveLength(0);
});

test("is off when no token is set", async () => {
  delete process.env.BRIEF_TOTALS_TOKEN;
  expect((await get(`Bearer ${TOKEN}`)).status).toBe(503);
});

test("says the database failed without details", async () => {
  (createAdminClient as jest.Mock).mockReturnValue(fakeDb({ shiftHigh: 0, paidByCohort: {} }, true));
  const res = await get(`Bearer ${TOKEN}`);
  expect(res.status).toBe(502);
  expect(await res.json()).toEqual({ error: "database" });
});
