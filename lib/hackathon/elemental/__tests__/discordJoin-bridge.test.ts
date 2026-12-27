/**
 * After a Discord link on the paid page, the sign-up becomes an island member
 * (elemental_sync_member_from_registration) before the guild join. A conflict
 * or an unconfirmed seat (a database error) never joins and never shows
 * success. Made-up ids only.
 */
import type { User } from "@supabase/supabase-js";

const REG_ID = "11111111-1111-4111-8111-111111111111";
const TOKEN = "0123456789abcdef0123456789abcdef";

const mockSync = jest.fn<Promise<string>, [string]>();
const mockJoin = jest.fn();
const mockNotify = jest.fn<Promise<void>, [string]>();
const mockClaim = jest.fn<Promise<boolean>, [string]>();
const updates: Record<string, unknown>[] = [];
let loaded: Record<string, unknown> | null;

jest.mock("@/lib/supabase/elemental-bridge", () => ({
  syncElementalMemberQuietly: (id: string) => mockSync(id),
  claimIslandConflict: (id: string) => mockClaim(id),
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

const mockHomeToken = jest.fn<Promise<string | null>, unknown[]>(async () => null);
const mockUnclaimed = jest.fn<Promise<string | null>, unknown[]>(async () => null);
jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({
  homePayTokenFor: (...a: unknown[]) => mockHomeToken(...a),
  unclaimedPaidTokenForEmail: (...a: unknown[]) => mockUnclaimed(...a),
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

import { completeElementalDiscordFromAccount, completeElementalDiscordLink, isServerLimitError } from "../discordJoin";

const user = { id: "22222222-2222-4222-8222-222222222222" } as User;

beforeEach(() => {
  process.env.ELEMENTAL_DISCORD_GUILD_ID = "800000000000000001";
  process.env.ELEMENTAL_DISCORD_ROLE_ID = "800000000000000002";
  mockSync.mockReset();
  mockJoin.mockReset();
  mockNotify.mockReset();
  mockNotify.mockResolvedValue(undefined);
  mockClaim.mockReset();
  mockClaim.mockResolvedValue(true);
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

it("a failed sync is not confirmed: no guild join, never success, and the page says try again or contact staff", async () => {
  mockJoin.mockResolvedValue({ ok: true });
  mockSync.mockResolvedValue("error");
  await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("error");
  expect(mockJoin).not.toHaveBeenCalled();
  expect(updates.some((u) => "discord_joined_at" in u)).toBe(false);
  expect(mockNotify).not.toHaveBeenCalled();
  // Pressing again once the island answers goes through.
  mockSync.mockResolvedValue("existing");
  await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("joined");
  expect(mockJoin).toHaveBeenCalledTimes(1);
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
    // Recorded on the sign-up through the one conditional update, and never marked joined.
    expect(mockClaim).toHaveBeenCalledWith(REG_ID);
    expect(updates.some((u) => "discord_joined_at" in u)).toBe(false);
  });

  it("pings staff once per sign-up, not once per press", async () => {
    mockSync.mockResolvedValue("conflict");
    mockClaim.mockResolvedValue(false); // already recorded
    loaded = { ...loaded, user_id: user.id, discord_error: "island_conflict" };
    await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("conflict");
    expect(mockNotify).not.toHaveBeenCalled();
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it("two callbacks at once ping once: only the call that claims the row pings", async () => {
    mockSync.mockResolvedValue("conflict");
    // As SQL: the first conditional update changes the row, the second finds it set.
    let claimed = false;
    mockClaim.mockImplementation(async () => {
      await Promise.resolve();
      const first = !claimed;
      claimed = true;
      return first;
    });
    const both = await Promise.all([
      completeElementalDiscordLink({ token: TOKEN, user, providerToken: null }),
      completeElementalDiscordLink({ token: TOKEN, user, providerToken: null }),
    ]);
    expect(both).toEqual(["conflict", "conflict"]);
    expect(mockClaim).toHaveBeenCalledTimes(2);
    expect(mockNotify).toHaveBeenCalledTimes(1);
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

  it("staff (state 'staff'), a relink and no edition yet still finish the link", async () => {
    mockJoin.mockResolvedValue({ ok: true });
    for (const state of ["staff", "relinked", "no_edition"]) {
      mockSync.mockResolvedValue(state);
      await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("joined");
    }
    expect(mockNotify).not.toHaveBeenCalled();
  });
});

it("a Discord already in 100 servers gets its own answer, not a generic error", async () => {
  mockJoin.mockResolvedValue({
    ok: false,
    state: "error",
    message: 'Discord 400: {"message": "You are at the 100 server limit.", "code": 30001}',
  });
  mockSync.mockResolvedValue("new");
  await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("server_limit");
});

it("recognises only Discord's server-limit error", () => {
  expect(isServerLimitError('Discord 400: {"message": "You are at the 100 server limit.", "code": 30001}')).toBe(true);
  expect(isServerLimitError('Discord 403: {"message": "Missing Access", "code": 50001}')).toBe(false);
  expect(isServerLimitError('Discord 400: {"code": 300011}')).toBe(false);
});

describe("the sign-up's own Discord again (HAC-117 permanent link)", () => {
  it("puts it back in the server even when the sign-up stays with another account, with no owner state", async () => {
    loaded = { ...loaded, user_id: "33333333-3333-4333-8333-333333333333", discord_user_id: "900000000000000001", discord_joined_at: "2026-12-05T10:00:00Z" };
    mockJoin.mockResolvedValue({ ok: true });
    mockSync.mockResolvedValue("existing");
    await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("joined");
    expect(mockJoin).toHaveBeenCalledTimes(1);
    // No claim: the only write is the join record, and it keeps the first join time.
    expect(updates).toEqual([{ discord_joined_at: "2026-12-05T10:00:00Z", discord_error: null }]);
  });

  it("still answers taken for a different Discord on a claimed sign-up", async () => {
    loaded = { ...loaded, user_id: "33333333-3333-4333-8333-333333333333", discord_user_id: "900000000000000099" };
    await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("taken");
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it("never re-joins a cancelled sign-up", async () => {
    loaded = { ...loaded, status: "cancelled", discord_user_id: "900000000000000001" };
    await expect(completeElementalDiscordLink({ token: TOKEN, user, providerToken: null })).resolves.toBe("error");
    expect(mockJoin).not.toHaveBeenCalled();
  });
});

describe("the permanent link finds a never-claimed sign-up by verified email", () => {
  it("claims the one unclaimed paid sign-up under the account's verified email", async () => {
    mockHomeToken.mockResolvedValueOnce(null);
    mockUnclaimed.mockResolvedValueOnce(TOKEN);
    mockJoin.mockResolvedValue({ ok: true });
    mockSync.mockResolvedValue("new");
    const verified = { ...user, email: "student@example.invalid", email_confirmed_at: "2026-12-07T00:00:00Z" } as User;
    await expect(completeElementalDiscordFromAccount({ user: verified, providerToken: null, eventSlug: "elemental-2026" })).resolves.toBe("joined");
    expect(mockUnclaimed).toHaveBeenCalledWith("elemental-2026", "student@example.invalid");
  });

  it("never matches by an unverified email", async () => {
    mockHomeToken.mockResolvedValueOnce(null);
    mockUnclaimed.mockClear();
    const unverified = { ...user, email: "student@example.invalid" } as User;
    await expect(completeElementalDiscordFromAccount({ user: unverified, providerToken: null, eventSlug: "elemental-2026" })).resolves.toBeNull();
    expect(mockUnclaimed).not.toHaveBeenCalled();
  });
});
