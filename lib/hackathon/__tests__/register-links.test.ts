/**
 * @jest-environment node
 */
const calls: { method: string; args: unknown[] }[][] = [];
const responses: { data?: unknown; error?: unknown }[] = [];

jest.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => {
      const query: { method: string; args: unknown[] }[] = [];
      calls.push(query);
      const builder: Record<string, unknown> = {};
      for (const method of ["update", "eq", "is", "gt", "or", "select"]) {
        builder[method] = (...args: unknown[]) => {
          query.push({ method, args });
          return builder;
        };
      }
      builder.then = (ok: (v: unknown) => unknown) => {
        const next = responses.shift() ?? {};
        return Promise.resolve({ data: next.data ?? null, error: next.error ?? null }).then(ok);
      };
      return builder;
    },
  }),
}));

import { claimRegisterLink } from "../register-links";

beforeEach(() => {
  calls.length = 0;
  responses.length = 0;
});

const used = (method: string) => calls.map((q) => q.filter((c) => c.method === method).map((c) => c.args));

describe("claimRegisterLink", () => {
  it("claims a link with no expiry in one update", async () => {
    responses.push({ data: [{ id: "l1" }] });
    expect(await claimRegisterLink("t")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(used("is")).toEqual([[["expires_at", null]]]);
  });

  it("falls through to a link that has not expired yet", async () => {
    responses.push({ data: [] }, { data: [{ id: "l1" }] });
    expect(await claimRegisterLink("t")).toBe(true);
    expect(used("gt")[1][0][0]).toBe("expires_at");
  });

  it("refuses a used or expired link, and never uses .or() (PostgREST re-applies it to the returned rows)", async () => {
    expect(await claimRegisterLink("t")).toBe(false);
    expect(calls).toHaveLength(2);
    for (const q of calls) expect(q.filter((c) => c.method === "or")).toEqual([]);
    for (const q of calls) expect(q.filter((c) => c.method === "eq").map((c) => c.args)).toEqual([["token", "t"], ["used", false]]);
  });

  it("throws on a database error instead of answering 'used'", async () => {
    responses.push({ error: { message: "boom" } });
    await expect(claimRegisterLink("t")).rejects.toThrow("register link claim failed: boom");
  });
});
