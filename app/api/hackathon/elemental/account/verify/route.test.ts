/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const paidRowsForEmail = jest.fn();
const accountLoginFor = jest.fn();
const linkRegistrationToUser = jest.fn();
const heldElsewhere = jest.fn();
const checkRateLimit = jest.fn();
const verifyOtp = jest.fn();

jest.mock("@/lib/hackathon/elemental/account-link", () => ({
  paidRowsForEmail: (...a: unknown[]) => paidRowsForEmail(...a),
  accountLoginFor: (...a: unknown[]) => accountLoginFor(...a),
  linkRegistrationToUser: (...a: unknown[]) => linkRegistrationToUser(...a),
  heldElsewhere: (...a: unknown[]) => heldElsewhere(...a),
}));
const issueUnlinkProof = jest.fn();
jest.mock("@/lib/hackathon/elemental/discord-unlink-proof", () => ({
  ...jest.requireActual("@/lib/hackathon/elemental/discord-unlink-proof"),
  issueUnlinkProof: (...a: unknown[]) => issueUnlinkProof(...a),
}));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: (...a: unknown[]) => checkRateLimit(...a) }));
jest.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { verifyOtp: (...a: unknown[]) => verifyOtp(...a) } }) }));

jest.mock("@/lib/hackathon/elemental/account-code-store");
const codeStore = jest.requireMock<typeof import("@/lib/hackathon/elemental/__mocks__/account-code-store")>(
  "@/lib/hackathon/elemental/account-code-store",
);
import { CODE_TTL_MS, SIGN_IN_SCOPE } from "@/lib/hackathon/elemental/account-code";

import { POST } from "./route";

const EMAIL = "mew@example.com";
const row = { id: "reg-1", status: "paid", userId: null as string | null, contactEmail: EMAIL, linkedAt: null };

async function verify(payload: unknown, origin = "http://localhost") {
  const req = new NextRequest("http://localhost/api/hackathon/elemental/account/verify", { method: "POST", body: JSON.stringify(payload), headers: { origin } });
  const res = await POST(req);
  return { status: res.status, json: await res.json(), cookie: res.cookies.get("el_discord_unlink") };
}
const good = () => codeStore.issueAccountCode(SIGN_IN_SCOPE, EMAIL);

beforeEach(() => {
  jest.clearAllMocks();
  codeStore.resetChallenges();
  process.env.ELEMENTAL_ACCOUNT_CODE_SECRET = "test-secret";
  checkRateLimit.mockResolvedValue({ allowed: true });
  paidRowsForEmail.mockResolvedValue([row]);
  accountLoginFor.mockResolvedValue({ userId: "user-1", tokenHash: "hash-1" });
  verifyOtp.mockResolvedValue({ error: null });
  linkRegistrationToUser.mockResolvedValue(true);
  heldElsewhere.mockResolvedValue(null);
  issueUnlinkProof.mockResolvedValue("p".repeat(43));
});

describe("POST /api/hackathon/elemental/account/verify (home sign-in)", () => {
  it("for 'not my Discord', reveals the sign-up page and sets a proof only after the code checks out", async () => {
    const token = "c".repeat(32);
    paidRowsForEmail.mockResolvedValue([{ ...row, userId: "friend-account", discordUserId: "100000000000000001", payToken: token }]);
    await good();
    const wrong = await verify({ email: EMAIL, code: "000000", purpose: "unlink" });
    expect(wrong.status).toBe(400);
    expect(JSON.stringify(wrong.json)).not.toContain(token);
    expect(wrong.cookie).toBeUndefined();

    const res = await verify({ email: EMAIL, code: await good(), purpose: "unlink" });
    expect(res.json).toEqual({ signedIn: true, next: `/hackathon/join/${token}?fix=discord` });
    expect(issueUnlinkProof).toHaveBeenCalledWith("reg-1", "user-1");
    expect(res.cookie).toMatchObject({ value: "p".repeat(43), httpOnly: true, path: "/hackathon/join" });
    expect(linkRegistrationToUser).not.toHaveBeenCalled();
  });

  it("signs in and links the paid sign-up", async () => {
    expect(await verify({ email: "Mew@example.com", code: await good() })).toEqual({ status: 200, json: { linked: true } });
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "hash-1", type: "magiclink" });
    expect(linkRegistrationToUser).toHaveBeenCalledWith(row, "user-1");
  });

  it("signs back in without relinking a sign-up that is already this account's", async () => {
    paidRowsForEmail.mockResolvedValue([{ ...row, userId: "user-1" }]);
    expect((await verify({ email: EMAIL, code: await good() })).status).toBe(200);
    expect(linkRegistrationToUser).not.toHaveBeenCalled();
  });

  it("refuses a wrong code, an expired one, and a pay-page code", async () => {
    const c = await good();
    expect(await verify({ email: EMAIL, code: `${c.slice(0, 5)}${(Number(c[5]) + 1) % 10}` })).toEqual({ status: 400, json: { error: "wrong" } });
    expect(await verify({ email: EMAIL, code: await codeStore.issueAccountCode(SIGN_IN_SCOPE, EMAIL, new Date(Date.now() - 2 * CODE_TTL_MS)) })).toEqual({
      status: 400,
      json: { error: "expired" },
    });
    expect((await verify({ email: EMAIL, code: await codeStore.issueAccountCode("a".repeat(32), EMAIL) })).json).toEqual({ error: "wrong" });
    expect(accountLoginFor).not.toHaveBeenCalled();
  });

  it("works once: the same code again is expired", async () => {
    const code = await good();
    expect((await verify({ email: EMAIL, code })).status).toBe(200);
    expect(await verify({ email: EMAIL, code })).toEqual({ status: 400, json: { error: "expired" } });
    expect(verifyOtp).toHaveBeenCalledTimes(1);
  });

  it("says wrong when the address has no paid sign-up", async () => {
    paidRowsForEmail.mockResolvedValue([]);
    expect(await verify({ email: EMAIL, code: await good() })).toEqual({ status: 400, json: { error: "wrong" } });
    expect(accountLoginFor).not.toHaveBeenCalled();
  });

  it("answers taken, before signing in, when the sign-up belongs to another account", async () => {
    paidRowsForEmail.mockResolvedValue([{ ...row, userId: "someone-else" }]);
    expect(await verify({ email: EMAIL, code: await good() })).toEqual({ status: 409, json: { error: "taken" } });
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("answers linked_discord, making no account, when a Discord account with another email holds the sign-up", async () => {
    paidRowsForEmail.mockResolvedValue([{ ...row, userId: "discord-acct" }]);
    heldElsewhere.mockResolvedValue("linked_discord");
    expect(await verify({ email: EMAIL, code: await good() })).toEqual({ status: 409, json: { error: "linked_discord" } });
    expect(heldElsewhere.mock.calls[0]).toEqual([["discord-acct"], EMAIL]);
    expect(accountLoginFor).not.toHaveBeenCalled();
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("doesn't ask who holds a sign-up nobody holds", async () => {
    await verify({ email: EMAIL, code: await good() });
    expect(heldElsewhere).not.toHaveBeenCalled();
  });

  it("counts every try and stops at the limit", async () => {
    checkRateLimit.mockResolvedValueOnce({ allowed: false }).mockResolvedValueOnce({ allowed: true });
    expect(await verify({ email: EMAIL, code: await good() })).toEqual({ status: 429, json: { error: "rate_limited" } });
    expect(paidRowsForEmail).not.toHaveBeenCalled();
  });

  it("refuses another site and a malformed code", async () => {
    expect((await verify({ email: EMAIL, code: await good() }, "https://evil.example")).status).toBe(403);
    expect((await verify({ email: EMAIL, code: "abc" })).status).toBe(400);
  });
});
