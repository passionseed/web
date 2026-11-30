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
let loaded: Record<string, unknown> | null;

jest.mock("@/lib/supabase/elemental-bridge", () => ({
  syncElementalMemberQuietly: (id: string) => mockSync(id),
}));
jest.mock("@/lib/discord/guildJoin", () => ({
  discordBotToken: () => "test-token",
  discordTokenOwner: async () => null,
  joinGuildWithRoles: (...args: unknown[]) => mockJoin(...args),
}));
jest.mock("@/lib/projectseed/discord", () => ({
  extractDiscordIdentity: () => ({ userId: "900000000000000001", username: "tester" }),
}));

/** A chainable stand-in for the admin client: every query resolves to what the test set. */
jest.mock("@/utils/supabase/admin", () => ({
  createAdminClient: () => {
    const chain: Record<string, unknown> = {};
    for (const m of ["from", "select", "update", "eq", "is", "or"]) chain[m] = () => chain;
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
