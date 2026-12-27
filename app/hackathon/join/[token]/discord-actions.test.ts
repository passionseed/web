/** @jest-environment node */

import { prepareElementalDiscordLink, unlinkElementalDiscordAction } from "./discord-actions";

jest.mock("server-only", () => ({}));

const mockSetCookie = jest.fn();
let mockProofCookie: string | undefined;
jest.mock("next/headers", () => ({
  cookies: async () => ({ set: mockSetCookie, get: (name: string) => (name === "el_discord_unlink" && mockProofCookie ? { value: mockProofCookie } : undefined) }),
}));

let mockUser: { id: string } | null = null;
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mockUser } }) } }),
}));

let mockRow: { id: string; status: string; user_id: string | null } | null;
jest.mock("@/utils/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mockRow, error: null }) }) }) }),
  }),
}));

const mockIssue = jest.fn(async () => "fresh-state-value");
jest.mock("@/lib/hackathon/elemental/discord-link-state", () => ({
  ...jest.requireActual("@/lib/hackathon/elemental/discord-link-state"),
  issueDiscordLinkState: (...a: unknown[]) => mockIssue(...(a as [])),
}));

const mockUnlink = jest.fn(async (..._a: unknown[]) => "signed_out");
jest.mock("@/lib/hackathon/elemental/discord-unlink", () => ({
  unlinkElementalDiscord: (...a: unknown[]) => mockUnlink(...a),
}));

const TOKEN = "0123456789abcdef0123456789abcdef";

beforeEach(() => {
  mockUser = null;
  mockProofCookie = undefined;
  mockRow = { id: "reg-1", status: "paid", user_id: null };
});

describe("prepareElementalDiscordLink (security review of #451)", () => {
  it("lets anyone with the pay link connect while the sign-up has no account, as before", async () => {
    expect(await prepareElementalDiscordLink(TOKEN)).toEqual({ ok: true });
    expect(mockIssue).not.toHaveBeenCalled();
    expect(mockSetCookie).not.toHaveBeenCalled();
  });

  it("refuses the pay link alone once the sign-up has an account", async () => {
    mockRow = { id: "reg-1", status: "paid", user_id: "owner" };
    expect(await prepareElementalDiscordLink(TOKEN)).toEqual({ ok: false, reason: "owner_session" });
    mockUser = { id: "someone-else" };
    expect(await prepareElementalDiscordLink(TOKEN)).toEqual({ ok: false, reason: "owner_session" });
    expect(mockIssue).not.toHaveBeenCalled();
    expect(mockSetCookie).not.toHaveBeenCalled();
  });

  it("gives the signed-in owner a one-time state in an httpOnly cookie for the callback", async () => {
    mockRow = { id: "reg-1", status: "paid", user_id: "owner" };
    mockUser = { id: "owner" };
    expect(await prepareElementalDiscordLink(TOKEN)).toEqual({ ok: true });
    expect(mockIssue).toHaveBeenCalledWith("reg-1", "owner");
    expect(mockSetCookie).toHaveBeenCalledWith(
      "el_discord_link",
      "fresh-state-value",
      expect.objectContaining({ httpOnly: true, path: "/auth/callback", maxAge: 600 }),
    );
  });

  it("refuses a malformed token", async () => {
    expect(await prepareElementalDiscordLink("nope")).toEqual({ ok: false, reason: "error" });
    expect(await prepareElementalDiscordLink(42)).toEqual({ ok: false, reason: "error" });
  });
});

describe("unlinkElementalDiscordAction", () => {
  it("passes the server session's user, so the pay link alone carries no say", async () => {
    expect(await unlinkElementalDiscordAction(TOKEN)).toBe("signed_out");
    expect(mockUnlink).toHaveBeenLastCalledWith(TOKEN, null, null);
    mockUser = { id: "owner" };
    mockProofCookie = "proof-value";
    await unlinkElementalDiscordAction(TOKEN);
    expect(mockUnlink).toHaveBeenLastCalledWith(TOKEN, { id: "owner" }, "proof-value");
  });

  it("drops the proof cookie once it is spent", async () => {
    mockUser = { id: "owner" };
    mockProofCookie = "proof-value";
    mockUnlink.mockResolvedValueOnce("unlinked");
    mockSetCookie.mockClear();
    expect(await unlinkElementalDiscordAction(TOKEN)).toBe("unlinked");
    expect(mockSetCookie).toHaveBeenCalledWith("el_discord_unlink", "", expect.objectContaining({ maxAge: 0, httpOnly: true }));
  });

  it("refuses a malformed token without looking further", async () => {
    mockUnlink.mockClear();
    expect(await unlinkElementalDiscordAction("nope")).toBe("error");
    expect(mockUnlink).not.toHaveBeenCalled();
  });
});
