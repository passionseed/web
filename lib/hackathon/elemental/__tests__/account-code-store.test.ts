/** @jest-environment node */

import { createClient } from "@supabase/supabase-js";

import { createAdminClient } from "@/utils/supabase/admin";

import { consumeAccountCode, issueAccountCode } from "../account-code-store";

jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

type Row = Record<string, unknown>;

/** One table behind PostgREST: insert, select and a conditional update with eq/is/gt filters, like the real server. */
function fakeTable() {
  const rows: Row[] = [];
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const matches = (row: Row, query: URLSearchParams) =>
    [...query.entries()].every(([key, value]) => {
      if (key === "select" || key === "limit") return true;
      const actual = row[key];
      if (value === "is.null") return actual == null;
      if (value.startsWith("eq.")) return String(actual) === value.slice(3);
      if (value.startsWith("gt.")) return String(actual) > value.slice(3);
      throw new Error(`unexpected filter ${key}=${value}`);
    });
  const fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    if (method === "POST") {
      rows.push({ id: `row-${rows.length + 1}`, consumed_at: null, ...(JSON.parse(String(init?.body)) as Row) });
      return new Response(null, { status: 201 });
    }
    if (method === "PATCH") {
      const body = JSON.parse(String(init?.body)) as Row;
      const hit = rows.filter((r) => matches(r, url.searchParams));
      hit.forEach((r) => Object.assign(r, body));
      return json(200, hit.map((r) => ({ id: r.id })));
    }
    if (method === "GET") return json(200, rows.filter((r) => matches(r, url.searchParams)).map((r) => ({ id: r.id })));
    throw new Error(`unexpected ${method}`);
  });
  (createAdminClient as jest.Mock).mockImplementation(() =>
    createClient("https://db.test", "service-role-test", {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { fetch: fetch as unknown as typeof globalThis.fetch },
    }),
  );
  return rows;
}

const TOKEN = "a".repeat(32);
const EMAIL = "mew@example.com";
const NOW = new Date("2026-12-01T12:00:00.000Z");
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

beforeEach(() => {
  process.env.ELEMENTAL_ACCOUNT_CODE_SECRET = "test-secret";
});

describe("email code challenges", () => {
  it("stores only keyed hashes and a ten-minute expiry", async () => {
    const rows = fakeTable();
    const code = await issueAccountCode(TOKEN, EMAIL, NOW);
    expect(code).toMatch(/^\d{6}$/);
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows[0])).not.toContain(code);
    expect(JSON.stringify(rows[0])).not.toContain(TOKEN);
    expect(JSON.stringify(rows[0])).not.toContain(EMAIL);
    expect(rows[0].expires_at).toBe(later(10).toISOString());
  });

  it("works once, then answers expired", async () => {
    fakeTable();
    const code = await issueAccountCode(TOKEN, EMAIL, NOW);
    await expect(consumeAccountCode(TOKEN, EMAIL, code, later(1))).resolves.toBe("ok");
    await expect(consumeAccountCode(TOKEN, EMAIL, code, later(2))).resolves.toBe("expired");
  });

  it("is expired after ten minutes and wrong for another sign-up, address or code", async () => {
    fakeTable();
    const code = await issueAccountCode(TOKEN, EMAIL, NOW);
    const other = code === "000000" ? "000001" : "000000";
    await expect(consumeAccountCode(TOKEN, EMAIL, other, later(1))).resolves.toBe("wrong");
    await expect(consumeAccountCode("b".repeat(32), EMAIL, code, later(1))).resolves.toBe("wrong");
    await expect(consumeAccountCode(TOKEN, "tan@example.com", code, later(1))).resolves.toBe("wrong");
    await expect(consumeAccountCode(TOKEN, EMAIL, code, later(11))).resolves.toBe("expired");
  });

  it("keeps an earlier code working when another is sent", async () => {
    fakeTable();
    const first = await issueAccountCode(TOKEN, EMAIL, NOW);
    await issueAccountCode(TOKEN, EMAIL, later(1));
    await expect(consumeAccountCode(TOKEN, EMAIL, first, later(2))).resolves.toBe("ok");
  });

  it("never passes without a key", async () => {
    fakeTable();
    const code = await issueAccountCode(TOKEN, EMAIL, NOW);
    delete process.env.ELEMENTAL_ACCOUNT_CODE_SECRET;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    try {
      await expect(consumeAccountCode(TOKEN, EMAIL, code, later(1))).resolves.toBe("wrong");
      await expect(issueAccountCode(TOKEN, EMAIL, NOW)).rejects.toThrow();
    } finally {
      if (serviceKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = serviceKey;
    }
  });
});
