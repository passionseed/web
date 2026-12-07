/** @jest-environment node */

import type { User } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";

import { discordTokenOwner, joinGuildWithRoles } from "@/lib/discord/guildJoin";
import { syncElementalMemberQuietly } from "@/lib/supabase/elemental-bridge";
import { createAdminClient } from "@/utils/supabase/admin";

import { consumeDiscordLinkState } from "../discord-link-state";
import { completeElementalDiscordLink } from "../discordJoin";

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));
jest.mock("../discord-link-state", () => ({ consumeDiscordLinkState: jest.fn() }));
// The island seat is confirmed before the guild join (discordJoin-bridge.test.ts covers the other answers).
jest.mock("@/lib/supabase/elemental-bridge", () => ({
  syncElementalMemberQuietly: jest.fn(),
  claimIslandConflict: jest.fn(),
}));
jest.mock("@/lib/discord/guildJoin", () => ({
  ...jest.requireActual("@/lib/discord/guildJoin"),
  joinGuildWithRoles: jest.fn(),
  discordTokenOwner: jest.fn(),
}));

const TOKEN = "0123456789abcdef0123456789abcdef";
const SIGNUP = "11111111-1111-4111-8111-111111111111";
const ACCOUNT = "22222222-2222-4222-8222-222222222222";
const OTHER_ACCOUNT = "33333333-3333-4333-8333-333333333333";
const DISCORD_ID = "100000000000000001";
const EARLIER = "2026-11-29T10:00:00.000Z";

type Signup = {
  id: string;
  status: string;
  user_id: string | null;
  discord_user_id: string | null;
  linked_at: string | null;
  discord_joined_at: string | null;
};

/**
 * A stand-in for PostgREST that keeps one sign-up row. It applies plain
 * eq/is filters like the real server, and rejects an or= filter combined with
 * a RETURNING select the way production PostgREST (< 14.4) does
 * (supabase/supabase#47283).
 */
function fakePostgrest(initial: Signup) {
  const db = { row: { ...initial }, patches: [] as Array<{ query: URLSearchParams; body: Record<string, unknown> }> };
  /** What the row looks like when the claim PATCH arrives (to simulate a race). */
  let beforeClaim: ((row: Signup) => void) | null = null;

  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const matches = (query: URLSearchParams) =>
    [...query.entries()].every(([key, value]) => {
      if (key === "select") return true;
      const actual = (db.row as Record<string, unknown>)[key];
      if (value === "is.null") return actual === null;
      if (value.startsWith("eq.")) return actual === value.slice(3);
      throw new Error(`fake PostgREST got an unexpected filter ${key}=${value}`);
    });

  const fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const objectWanted = new Headers(init?.headers).get("Accept")?.includes("vnd.pgrst.object") ?? false;

    if (method === "GET") {
      const row = { ...db.row, hackathon_event_registration_members: [{ position: 1, nickname: "Tester", full_name: "Test Person" }] };
      return json(200, objectWanted ? row : [row]);
    }

    if (method === "PATCH") {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      db.patches.push({ query: url.searchParams, body });
      const returning = url.searchParams.has("select");
      if (url.searchParams.has("or") && returning) {
        return json(400, { code: "42703", details: null, hint: null, message: "column hackathon_event_registrations.user_id does not exist" });
      }
      if (returning && beforeClaim) beforeClaim(db.row);
      const hit = matches(url.searchParams);
      if (hit) Object.assign(db.row, body);
      if (!returning) return new Response(null, { status: 204 });
      if (objectWanted && !hit) {
        return json(406, { code: "PGRST116", details: "The result contains 0 rows", hint: null, message: "JSON object requested, multiple (or no) rows returned" });
      }
      const rows = hit ? [{ id: db.row.id }] : [];
      return json(200, objectWanted ? rows[0] : rows);
    }

    throw new Error(`fake PostgREST got an unexpected ${method}`);
  });

  return {
    db,
    fetch,
    claim: () => db.patches.find((p) => p.query.has("select")),
    raceBeforeClaim(change: (row: Signup) => void) {
      beforeClaim = change;
    },
  };
}

function discordUser(id = ACCOUNT): User {
  return {
    id,
    identities: [{ provider: "discord", id: DISCORD_ID, identity_data: { user_name: "tester" } }],
  } as unknown as User;
}

function setup(row: Partial<Signup> = {}) {
  const server = fakePostgrest({
    id: SIGNUP,
    status: "paid",
    user_id: null,
    discord_user_id: null,
    linked_at: null,
    discord_joined_at: null,
    ...row,
  });
  (createAdminClient as jest.Mock).mockImplementation(() =>
    createClient("https://db.test", "service-role-test", {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { fetch: server.fetch as unknown as typeof fetch },
    }),
  );
  return server;
}

const OWNER_STATE = "owner-started-this-state-0123456789abcdef0123";

const link = (user = discordUser(), linkState: string | null = null) =>
  completeElementalDiscordLink({ token: TOKEN, user, providerToken: "discord-access-token", linkState });

describe("completeElementalDiscordLink", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.DISCORD_BOT_TOKEN = "test-bot";
    process.env.ELEMENTAL_DISCORD_GUILD_ID = "test-guild";
    process.env.ELEMENTAL_DISCORD_ROLE_ID = "test-role";
    delete process.env.DISCORD_SHIFT_BOT_TOKEN;
    (discordTokenOwner as jest.Mock).mockResolvedValue(DISCORD_ID);
    (joinGuildWithRoles as jest.Mock).mockResolvedValue({ ok: true, state: "joined" });
    // Only the state the sign-up's owner was given, for this sign-up and owner, passes.
    (consumeDiscordLinkState as jest.Mock).mockImplementation(
      async (state: string | null, registrationId: string, owner: string) =>
        state === OWNER_STATE && registrationId === SIGNUP && owner === OTHER_ACCOUNT,
    );
    (syncElementalMemberQuietly as jest.Mock).mockResolvedValue("new");
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
  });

  it("links a paid, unclaimed sign-up and gives the Elemental role", async () => {
    const server = setup();

    await expect(link()).resolves.toBe("joined");

    const claim = server.claim()!;
    expect(claim.query.has("or")).toBe(false);
    expect(claim.query.get("id")).toBe(`eq.${SIGNUP}`);
    expect(claim.query.get("status")).toBe("eq.paid");
    expect(claim.query.get("user_id")).toBe("is.null");
    expect(server.db.row.user_id).toBe(ACCOUNT);
    expect(server.db.row.discord_joined_at).not.toBeNull();

    const join = (joinGuildWithRoles as jest.Mock).mock.calls[0][0];
    expect(join.discordUserId).toBe(DISCORD_ID);
    expect(join.accessToken).toBe("discord-access-token");
    expect(join.nickname).toBe("Tester");
    await expect(join.roleIds()).resolves.toEqual(["test-role"]);
  });

  it("lets the same account press Connect again and still get the role", async () => {
    const server = setup({ user_id: ACCOUNT, linked_at: EARLIER });
    (joinGuildWithRoles as jest.Mock).mockResolvedValue({ ok: true, state: "already_member" });

    await expect(link()).resolves.toBe("joined");

    const claim = server.claim()!;
    expect(claim.query.has("or")).toBe(false);
    expect(claim.query.get("user_id")).toBe(`eq.${ACCOUNT}`);
    expect(claim.body.linked_at).toBe(EARLIER);
    expect(joinGuildWithRoles).toHaveBeenCalledTimes(1);
  });

  it("refuses a sign-up another account already holds, without writing", async () => {
    const server = setup({ user_id: OTHER_ACCOUNT, discord_user_id: "100000000000000002" });

    await expect(link()).resolves.toBe("taken");

    expect(server.db.patches).toHaveLength(0);
    expect(joinGuildWithRoles).not.toHaveBeenCalled();
  });

  it("adds Discord as a second account when the sign-up's own account started it", async () => {
    const server = setup({ user_id: OTHER_ACCOUNT, linked_at: EARLIER });

    await expect(link(discordUser(), OWNER_STATE)).resolves.toBe("joined");

    expect(consumeDiscordLinkState).toHaveBeenCalledWith(OWNER_STATE, SIGNUP, OTHER_ACCOUNT);
    const claim = server.claim()!;
    expect(claim.query.has("or")).toBe(false);
    expect(claim.query.get("user_id")).toBe(`eq.${OTHER_ACCOUNT}`);
    expect(claim.query.get("discord_user_id")).toBe("is.null");
    expect(claim.body).toEqual({ discord_user_id: DISCORD_ID, discord_username: "tester" });
    expect(server.db.row.user_id).toBe(OTHER_ACCOUNT);
    expect(joinGuildWithRoles).toHaveBeenCalledTimes(1);
  });

  it("the sign-in retry after a refused link: the Discord's own account joins, the seat stays put, a replay only re-joins", async () => {
    const server = setup({ user_id: OTHER_ACCOUNT, linked_at: EARLIER });
    // The account the student once made with "sign in with Discord".
    const discordsOwnAccount = discordUser(ACCOUNT);

    await expect(link(discordsOwnAccount, OWNER_STATE)).resolves.toBe("joined");

    expect(consumeDiscordLinkState).toHaveBeenCalledWith(OWNER_STATE, SIGNUP, OTHER_ACCOUNT);
    expect(server.db.row.user_id).toBe(OTHER_ACCOUNT);
    expect(server.db.row.discord_user_id).toBe(DISCORD_ID);
    expect(server.db.row.discord_joined_at).not.toBeNull();

    // Replaying the same callback (HAC-117): the Discord is already the sign-up's own, so it
    // is only put back in the server. Nothing is claimed: the seat and its Discord stay put.
    await expect(link(discordsOwnAccount, null)).resolves.toBe("joined");
    expect(server.db.row.user_id).toBe(OTHER_ACCOUNT);
    expect(server.db.row.discord_user_id).toBe(DISCORD_ID);
    expect(consumeDiscordLinkState).toHaveBeenCalledTimes(1);
    expect(joinGuildWithRoles).toHaveBeenCalledTimes(2);
  });

  it("never lets the pay link alone add a second account to a sign-up that has one", async () => {
    const server = setup({ user_id: OTHER_ACCOUNT, linked_at: EARLIER });

    await expect(link()).resolves.toBe("owner_session");

    expect(server.db.patches).toHaveLength(0);
    expect(server.db.row.discord_user_id).toBeNull();
    expect(joinGuildWithRoles).not.toHaveBeenCalled();
  });

  it("refuses a state that isn't this sign-up owner's, or was already spent", async () => {
    const server = setup({ user_id: OTHER_ACCOUNT, linked_at: EARLIER });

    await expect(link(discordUser(), "someone-elses-state-0123456789abcdef0123456")).resolves.toBe("owner_session");
    (consumeDiscordLinkState as jest.Mock).mockResolvedValueOnce(false);
    await expect(link(discordUser(), OWNER_STATE)).resolves.toBe("owner_session");

    expect(server.db.patches).toHaveLength(0);
    expect(joinGuildWithRoles).not.toHaveBeenCalled();
  });

  it("needs no state while the sign-up has no account (the pay page)", async () => {
    setup();

    await expect(link()).resolves.toBe("joined");

    expect(consumeDiscordLinkState).not.toHaveBeenCalled();
  });

  it("refuses an unpaid sign-up, without writing", async () => {
    const server = setup({ status: "pending" });

    await expect(link()).resolves.toBe("not_paid");

    expect(server.db.patches).toHaveLength(0);
  });

  it("loses cleanly when another account claims it between the read and the write", async () => {
    const server = setup();
    server.raceBeforeClaim((row) => {
      row.user_id = OTHER_ACCOUNT;
      row.discord_user_id = "100000000000000002";
    });

    await expect(link()).resolves.toBe("taken");

    expect(server.db.row.user_id).toBe(OTHER_ACCOUNT);
    expect(joinGuildWithRoles).not.toHaveBeenCalled();
  });

  it("still joins when a second callback for the same account linked it first", async () => {
    const server = setup();
    server.raceBeforeClaim((row) => {
      row.user_id = ACCOUNT;
      row.linked_at = EARLIER;
    });

    await expect(link()).resolves.toBe("joined");

    expect(server.db.row.user_id).toBe(ACCOUNT);
    expect(joinGuildWithRoles).toHaveBeenCalledTimes(1);
    expect(server.db.patches.at(-1)!.body).toMatchObject({ discord_error: null });
  });

  it("does not link a sign-up that stopped being paid between the read and the write", async () => {
    const server = setup();
    server.raceBeforeClaim((row) => {
      row.status = "cancelled";
    });

    await expect(link()).resolves.toBe("error");

    expect(server.db.row.user_id).toBeNull();
    expect(joinGuildWithRoles).not.toHaveBeenCalled();
  });

  it("keeps the link and records why when they are not in the server yet", async () => {
    const server = setup();
    (discordTokenOwner as jest.Mock).mockResolvedValue(null);
    (joinGuildWithRoles as jest.Mock).mockResolvedValue({ ok: false, state: "not_member", message: "Unknown Member" });

    await expect(link()).resolves.toBe("not_member");

    expect(server.db.row.user_id).toBe(ACCOUNT);
    expect((joinGuildWithRoles as jest.Mock).mock.calls[0][0].accessToken).toBeNull();
    expect(server.db.patches.at(-1)!.body).toEqual({ discord_error: "not_in_server" });
  });
});
