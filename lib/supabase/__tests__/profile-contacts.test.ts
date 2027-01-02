/** @jest-environment node */
import { discordForMessage, loginAccounts, profileEmails } from "@/lib/supabase/profile-contacts";

const mockGetUser = jest.fn();
const mockIn = jest.fn();
jest.mock("@/utils/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { getUserById: mockGetUser } },
    from: () => ({ select: () => ({ in: mockIn }) }),
  }),
}));

const discord = { provider: "discord", id: "row-id", identity_data: { provider_id: "100000000000000001" } };
const user = (over: object) => ({
  data: { user: { id: "a", email: "a@example.invalid", email_confirmed_at: "2026-01-01", identities: [], ...over } },
});

beforeEach(() => jest.resetAllMocks());

it("takes the Discord account from the login", async () => {
  mockGetUser.mockResolvedValue(user({ identities: [discord] }));
  expect((await loginAccounts(["a"])).get("a")).toEqual({ email: "a@example.invalid", discordId: "100000000000000001" });
  mockGetUser.mockResolvedValue(user({ user_metadata: { provider_id: "100000000000000002" } }));
  expect((await loginAccounts(["a"])).get("a")?.discordId).toBeNull();
  expect(mockIn).not.toHaveBeenCalled();
});

it("leaves out an email nobody has confirmed", async () => {
  mockGetUser.mockResolvedValue(user({ email_confirmed_at: null }));
  expect((await loginAccounts(["a"])).get("a")?.email).toBeNull();
});

it("asks once per person and skips missing ones", async () => {
  mockGetUser.mockResolvedValue({ data: { user: null } });
  expect((await loginAccounts(["a", "a", null, undefined])).size).toBe(0);
  expect(mockGetUser).toHaveBeenCalledTimes(1);
});

it("a message with nowhere to go is skipped, not an error", async () => {
  mockGetUser.mockRejectedValue(new Error("down"));
  await expect(discordForMessage("a")).resolves.toBeNull();
  await expect(discordForMessage(null)).resolves.toBeNull();
});

it("loads emails for a list in one request", async () => {
  mockIn.mockResolvedValue({ data: [{ id: "a", email: "a@example.invalid" }, { id: "b", email: null }], error: null });
  expect(await profileEmails(["a", "b", "a"])).toEqual(new Map([["a", "a@example.invalid"], ["b", null]]));
  expect(mockIn).toHaveBeenCalledWith("id", ["a", "b"]);
});
