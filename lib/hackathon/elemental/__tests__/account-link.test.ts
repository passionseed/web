/**
 * @jest-environment node
 */
jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

import { createAdminClient } from "@/utils/supabase/admin";

import { linkRegistrationToUser } from "../account-link";

type Row = { id: string; user_id: string | null; status: string; linked_at: string | null };

/**
 * A stand-in for the service-role client with one sign-up row. It applies
 * eq/is filters, and fails an or= filter the way production PostgREST
 * (< 14.4) does on an UPDATE that returns rows (supabase/supabase#47283).
 */
function fakeDb(row: Row, beforeWrite?: (r: Row) => void) {
  const calls: string[] = [];
  (createAdminClient as jest.Mock).mockReturnValue({
    from: () => {
      const state: { patch: Partial<Row> | null; filters: [keyof Row, unknown][]; or: boolean } = { patch: null, filters: [], or: false };
      const q = {
        select: () => q,
        update: (patch: Partial<Row>) => ((state.patch = patch), q),
        eq: (col: keyof Row, val: unknown) => (state.filters.push([col, val]), q),
        is: (col: keyof Row, val: unknown) => (state.filters.push([col, val]), q),
        or: () => ((state.or = true), q),
        maybeSingle: async () => {
          if (state.patch) {
            calls.push("update");
            if (state.or) return { data: null, error: { code: "42703", message: "column hackathon_event_registrations.user_id does not exist" } };
            beforeWrite?.(row);
            const hit = state.filters.every(([col, val]) => row[col] === val);
            if (hit) Object.assign(row, state.patch);
            return { data: hit ? { id: row.id } : null, error: null };
          }
          calls.push("select");
          return { data: { user_id: row.user_id, status: row.status }, error: null };
        },
      };
      return q;
    },
  });
  return calls;
}

const ROW = (over: Partial<Row> = {}): Row => ({ id: "r1", user_id: null, status: "paid", linked_at: null, ...over });

describe("linkRegistrationToUser", () => {
  it("links an unclaimed sign-up with plain filters, never or=", async () => {
    const row = ROW();
    fakeDb(row);
    expect(await linkRegistrationToUser({ id: "r1", userId: null, linkedAt: null }, "u1")).toBe(true);
    expect(row.user_id).toBe("u1");
    expect(row.linked_at).toEqual(expect.any(String));
  });

  it("is fine when the sign-up already has this account", async () => {
    const row = ROW({ user_id: "u1", linked_at: "2026-11-30T00:00:00Z" });
    fakeDb(row);
    expect(await linkRegistrationToUser({ id: "r1", userId: "u1", linkedAt: row.linked_at }, "u1")).toBe(true);
    expect(row.linked_at).toBe("2026-11-30T00:00:00Z");
  });

  it("refuses a sign-up another account holds, without writing", async () => {
    const calls = fakeDb(ROW({ user_id: "u2" }));
    expect(await linkRegistrationToUser({ id: "r1", userId: "u2", linkedAt: null }, "u1")).toBe(false);
    expect(calls).toEqual([]);
  });

  it("loses cleanly when another account claims it between the read and the write", async () => {
    const row = ROW();
    fakeDb(row, (r) => {
      r.user_id = "u2";
    });
    expect(await linkRegistrationToUser({ id: "r1", userId: null, linkedAt: null }, "u1")).toBe(false);
    expect(row.user_id).toBe("u2");
  });

  it("succeeds when a second request for the same account linked it first", async () => {
    const row = ROW();
    fakeDb(row, (r) => {
      r.user_id = "u1";
    });
    expect(await linkRegistrationToUser({ id: "r1", userId: null, linkedAt: null }, "u1")).toBe(true);
  });
});
