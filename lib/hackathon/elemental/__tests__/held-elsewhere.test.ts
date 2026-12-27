/**
 * @jest-environment node
 */
jest.mock("server-only", () => ({}));
jest.mock("resend", () => ({ Resend: jest.fn() }));
jest.mock("@/lib/email/brevo-fallback", () => ({ sendTransactional: jest.fn() }));

const getUserById = jest.fn();
jest.mock("@/utils/supabase/admin", () => ({
  createAdminClient: () => ({ auth: { admin: { getUserById: (...a: unknown[]) => getUserById(...a) } } }),
}));

import { heldElsewhere } from "../account-link";

const users: Record<string, unknown> = {
  discord: { id: "discord", email: "someone@discord.example", identities: [{ provider: "discord" }], app_metadata: { providers: ["discord"] } },
  mine: { id: "mine", email: "Mew@Example.com", identities: [{ provider: "email" }], app_metadata: { providers: ["email"] } },
  other: { id: "other", email: "other@example.com", identities: [{ provider: "email" }], app_metadata: { providers: ["email"] } },
};

beforeEach(() => {
  getUserById.mockReset();
  getUserById.mockImplementation(async (id: string) => ({ data: { user: users[id] ?? null }, error: null }));
});

describe("heldElsewhere", () => {
  it("is null when nobody holds the sign-up, without asking", async () => {
    expect(await heldElsewhere([], "mew@example.com")).toBeNull();
    expect(getUserById).not.toHaveBeenCalled();
  });

  it("is null when the account for this email holds it, whatever the case", async () => {
    expect(await heldElsewhere(["mine"], "mew@example.com")).toBeNull();
  });

  it("says linked_discord when a Discord account with another email holds it", async () => {
    expect(await heldElsewhere(["discord"], "mew@example.com")).toBe("linked_discord");
  });

  it("says taken when another email account holds it", async () => {
    expect(await heldElsewhere(["other"], "mew@example.com")).toBe("taken");
  });

  it("says taken when the holding account is gone", async () => {
    getUserById.mockResolvedValueOnce({ data: { user: null }, error: Object.assign(new Error("User not found"), { status: 404 }) });
    expect(await heldElsewhere(["gone"], "mew@example.com")).toBe("taken");
  });

  it("throws when the account can't be read", async () => {
    getUserById.mockResolvedValueOnce({ data: { user: null }, error: new Error("boom") });
    await expect(heldElsewhere(["discord"], "mew@example.com")).rejects.toThrow("boom");
  });
});
