/**
 * After a Discord link on the paid page, the sign-up becomes an island member
 * (elemental_sync_member_from_registration), best effort: the link's outcome
 * never depends on it. Made-up ids only.
 */
import type { User } from "@supabase/supabase-js";

const REG_ID = "11111111-1111-4111-8111-111111111111";
const TOKEN = "0123456789abcdef0123456789abcdef";

const mockSync = jest.fn<Promise<string>, [string]>();
const mockJoin = jest.fn();
const mockNotify = jest.fn<Promise<void>, [string]>();
const updates: Record<string, unknown>[] = [];
let loaded: Record<string, unknown> | null;

jest.mock("@/lib/supabase/elemental-bridge", () => ({
  syncElementalMemberQuietly: (id: string) => mockSync(id),
}));
jest.mock("@/lib/discord/guildJoin", () => ({
  discordBotToken: () => "test-token",
  discordTokenOwner: async () => null,
  joinGuildWithRoles: (...args: unknown[]) => mockJoin(...args),
}));
jest.mock("../notify", () => ({
  notifyElementalIslandConflict: (id: string) => mockNotify(id),
}));
jest.mock("@/lib/projectseed/discord", () => ({
  extractDiscordIdentity: () => ({ userId: "900000000000000001", username: "tester" }),
}));

/** A chainable stand-in for the admin client: every query resolves to what the test set. */
jest.mock("@/utils/supabase/admin", () => ({
  createAdminClient: () => {
    const chain: Record<string, unknown> = {};
    for (const m of ["from", "select", "eq", "is", "or"]) chain[m] = () => chain;
    chain.update = (body: Record<string, unknown>) => {
      updates.push(body);
      return chain;
    };
    chain.maybeSingle = async () => ({ data: loaded ?? { id: REG_ID }, error: null });
    // The last update(...).eq(...) is awaited directly.
    chain.then = (resolve: (v: unknown) => void) => resolve({ error: null });
    return chain;
  },
}));

import { completeElementalDiscordLink } from "../discordJoin";

const user = { id: "22222222-2222-4222-8222-222222222222" } as User;

beforeEach(() => {
  process.env.ELEMENTAL_DISCORD_GUILD_ID = "800000000000000001";
  process.env.ELEMENTAL_DISCORD_ROLE_ID = "800000000000000002";
  mockSync.mockReset();
  mockJoin.mockReset();
  mockNotify.mockReset();
  mockNotify.mockResolvedValue(undefined);
  updates.length = 0;
  loaded = {
    id: REG_ID,
    status: "paid",
    user_id: null,
    linked_at: null,
    discord_joined_at: null,
    hackathon_event_registration_members: [{ position: 1, nickname: "Tester", full_name: "Test Person" }],
  };
});

it("syncs the island member after a successful link", async () => {
  mockJoin.mockResolvedValue({ ok: true });
  mockSync.mockResolvedValue("new");
  await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("joined");
  expect(mockSync).toHaveBeenCalledWith(REG_ID);
});

it("still syncs when the guild join failed, and keeps the join's outcome", async () => {
  mockJoin.mockResolvedValue({ ok: false, state: "not_member", message: "x" });
  mockSync.mockResolvedValue("new");
  await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("not_member");
  expect(mockSync).toHaveBeenCalledTimes(1);
});

it("a failed sync never fails the link", async () => {
  mockJoin.mockResolvedValue({ ok: true });
  mockSync.mockResolvedValue("error");
  await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("joined");
});

it("does not sync an unpaid sign-up", async () => {
  loaded = { ...loaded, status: "pending" };
  await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("not_paid");
  expect(mockSync).not.toHaveBeenCalled();
});

describe("one Discord account on two paid sign-ups (sync state 'conflict')", () => {
  it("is never reported as success: no guild join, the page gets 'conflict', staff get one ping with the registration id only", async () => {
    mockSync.mockResolvedValue("conflict");
    await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("conflict");
    expect(mockJoin).not.toHaveBeenCalled();
    expect(mockNotify).toHaveBeenCalledTimes(1);
    expect(mockNotify).toHaveBeenCalledWith(REG_ID);
    // Recorded on the sign-up, and never marked joined.
    expect(updates).toContainEqual({ discord_error: "island_conflict" });
    expect(updates.some((u) => "discord_joined_at" in u)).toBe(false);
  });

  it("pings staff once per sign-up, not once per press", async () => {
    mockSync.mockResolvedValue("conflict");
    loaded = { ...loaded, user_id: user.id, discord_error: "island_conflict" };
    await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("conflict");
    expect(mockNotify).not.toHaveBeenCalled();
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it("the island sync runs before the guild join", async () => {
    const order: string[] = [];
    mockSync.mockImplementation(async () => {
      order.push("sync");
      return "new";
    });
    mockJoin.mockImplementation(async () => {
      order.push("join");
      return { ok: true };
    });
    await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("joined");
    expect(order).toEqual(["sync", "join"]);
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("staff (state 'staff') and a database error still finish the link as before", async () => {
    mockJoin.mockResolvedValue({ ok: true });
    for (const state of ["staff", "error", "relinked"]) {
      mockSync.mockResolvedValue(state);
      await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("joined");
    }
    expect(mockNotify).not.toHaveBeenCalled();
  });
});
