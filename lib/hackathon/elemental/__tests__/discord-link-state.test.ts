/** @jest-environment node */

import { createClient } from "@supabase/supabase-js";

import { createAdminClient } from "@/utils/supabase/admin";

import { consumeDiscordLinkState, discordLinkStateCookieOptions, issueDiscordLinkState } from "../discord-link-state";

jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

type Row = Record<string, unknown>;

function fakeTable() {
  const rows: Row[] = [];
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const matches = (row: Row, query: URLSearchParams) =>
    [...query.entries()].every(([key, value]) => {
      if (key === "select") return true;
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
      rows.push({ consumed_at: null, ...(JSON.parse(String(init?.body)) as Row) });
      return new Response(null, { status: 201 });
    }
    if (method === "PATCH") {
      const body = JSON.parse(String(init?.body)) as Row;
      const hit = rows.filter((r) => matches(r, url.searchParams));
      hit.forEach((r) => Object.assign(r, body));
      return json(200, hit.map((r) => ({ state_hash: r.state_hash })));
    }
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

const SIGNUP = "11111111-1111-4111-8111-111111111111";
const OTHER_SIGNUP = "44444444-4444-4444-8444-444444444444";
const OWNER = "22222222-2222-4222-8222-222222222222";
const SOMEONE = "33333333-3333-4333-8333-333333333333";
const NOW = new Date("2026-12-01T12:00:00.000Z");
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

describe("Discord link state", () => {
  it("stores only the hash, bound to the sign-up and its owner, for ten minutes", async () => {
    const rows = fakeTable();
    const state = await issueDiscordLinkState(SIGNUP, OWNER, NOW);
    expect(state.length).toBeGreaterThanOrEqual(43);
    expect(rows).toEqual([
      expect.objectContaining({ registration_id: SIGNUP, owner_user_id: OWNER, expires_at: later(10).toISOString() }),
    ]);
    expect(JSON.stringify(rows)).not.toContain(state);
  });

  it("is spent once", async () => {
    fakeTable();
    const state = await issueDiscordLinkState(SIGNUP, OWNER, NOW);
    await expect(consumeDiscordLinkState(state, SIGNUP, OWNER, later(1))).resolves.toBe(true);
    await expect(consumeDiscordLinkState(state, SIGNUP, OWNER, later(2))).resolves.toBe(false);
  });

  it("works only for its own sign-up and owner, and not after ten minutes", async () => {
    fakeTable();
    const state = await issueDiscordLinkState(SIGNUP, OWNER, NOW);
    await expect(consumeDiscordLinkState(state, OTHER_SIGNUP, OWNER, later(1))).resolves.toBe(false);
    await expect(consumeDiscordLinkState(state, SIGNUP, SOMEONE, later(1))).resolves.toBe(false);
    await expect(consumeDiscordLinkState(state, SIGNUP, OWNER, later(11))).resolves.toBe(false);
  });

  it("refuses a missing or made-up state without asking the database", async () => {
    fakeTable();
    await expect(consumeDiscordLinkState(null, SIGNUP, OWNER)).resolves.toBe(false);
    await expect(consumeDiscordLinkState("short", SIGNUP, OWNER)).resolves.toBe(false);
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it("rides in an httpOnly cookie only the auth callback sees", () => {
    expect(discordLinkStateCookieOptions()).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/auth/callback", maxAge: 600 });
  });
});
