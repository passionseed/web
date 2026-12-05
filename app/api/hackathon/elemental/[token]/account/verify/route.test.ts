/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const loadAccountRow = jest.fn();
const accountLoginFor = jest.fn();
const linkRegistrationToUser = jest.fn();
const heldElsewhere = jest.fn();
const checkRateLimit = jest.fn();
const verifyOtp = jest.fn();

jest.mock("@/lib/hackathon/elemental/account-link", () => ({
  loadAccountRow: (...a: unknown[]) => loadAccountRow(...a),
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
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({ auth: { verifyOtp: (...a: unknown[]) => verifyOtp(...a) } }),
}));

jest.mock("@/lib/hackathon/elemental/account-code-store");
const codeStore = jest.requireMock<typeof import("@/lib/hackathon/elemental/__mocks__/account-code-store")>(
  "@/lib/hackathon/elemental/account-code-store",
);
import { CODE_TTL_MS } from "@/lib/hackathon/elemental/account-code";

import { POST } from "./route";

const TOKEN = "a".repeat(32);
const OTHER = "b".repeat(32);
const EMAIL = "mew@example.com";
const paid = { id: "reg-1", status: "paid", userId: null, contactEmail: EMAIL, linkedAt: null };

async function verify(code: unknown, { token = TOKEN, origin = "http://localhost", purpose }: { token?: string; origin?: string; purpose?: string } = {}) {
  const req = new NextRequest(`http://localhost/api/hackathon/elemental/${token}/account/verify`, {
    method: "POST",
    body: JSON.stringify({ code, purpose }),
    headers: { origin },
  });
  const res = await POST(req, { params: Promise.resolve({ token }) });
  return { status: res.status, json: await res.json(), cookie: res.cookies.get("el_discord_unlink") };
}

const good = () => codeStore.issueAccountCode(TOKEN, EMAIL);

beforeEach(() => {
  jest.clearAllMocks();
  codeStore.resetChallenges();
  process.env.ELEMENTAL_ACCOUNT_CODE_SECRET = "test-secret";
  loadAccountRow.mockResolvedValue(paid);
  checkRateLimit.mockResolvedValue({ allowed: true });
  accountLoginFor.mockResolvedValue({ userId: "user-1", tokenHash: "hash-1" });
  verifyOtp.mockResolvedValue({ error: null });
  linkRegistrationToUser.mockResolvedValue(true);
  heldElsewhere.mockResolvedValue(null);
  issueUnlinkProof.mockResolvedValue("p".repeat(43));
});

describe("POST /api/hackathon/elemental/[token]/account/verify", () => {
  it("for 'not my Discord', signs in to the sign-up's email account even while another account holds it, and links nothing", async () => {
    loadAccountRow.mockResolvedValue({ ...paid, userId: "friend-account", discordUserId: "100000000000000001" });
    const res = await verify(await good(), { purpose: "unlink" });
    expect(res).toMatchObject({ status: 200, json: { signedIn: true } });
    // The proof the unlink needs, bound to this sign-up and the account just signed in to.
    expect(issueUnlinkProof).toHaveBeenCalledWith("reg-1", "user-1");
    expect(res.cookie).toMatchObject({ value: "p".repeat(43), httpOnly: true, path: "/hackathon/join", maxAge: 600 });
    expect(heldElsewhere).not.toHaveBeenCalled();
    expect(accountLoginFor).toHaveBeenCalledWith(EMAIL);
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "hash-1", type: "magiclink" });
    expect(linkRegistrationToUser).not.toHaveBeenCalled();
  });

  it("for 'not my Discord', still needs the right code", async () => {
    loadAccountRow.mockResolvedValue({ ...paid, userId: "friend-account", discordUserId: "100000000000000001" });
    await good();
    const res = await verify("000000", { purpose: "unlink" });
    expect(res.status).toBe(400);
    expect(res.cookie).toBeUndefined();
    expect(issueUnlinkProof).not.toHaveBeenCalled();
    expect(accountLoginFor).not.toHaveBeenCalled();
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("signs in and links the sign-up on the right code", async () => {
    expect(await verify(await good())).toEqual({ status: 200, json: { linked: true } });
    expect(accountLoginFor).toHaveBeenCalledWith(EMAIL);
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "hash-1", type: "magiclink" });
    expect(linkRegistrationToUser).toHaveBeenCalledWith(paid, "user-1");
  });

  it("works once: the same code again is expired, and makes no second session", async () => {
    const c = await good();
    expect((await verify(c)).status).toBe(200);
    expect(await verify(c)).toEqual({ status: 400, json: { error: "expired" } });
    expect(accountLoginFor).toHaveBeenCalledTimes(1);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
  });

  it("lets only one of two racing tries with the same code through", async () => {
    const c = await good();
    const results = await Promise.all([verify(c), verify(c)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
  });

  it("takes a pasted code with a space", async () => {
    const c = await good();
    expect((await verify(`${c.slice(0, 3)} ${c.slice(3)}`)).status).toBe(200);
  });

  it("refuses a wrong code without touching any account", async () => {
    const c = await good();
    const wrong = `${c.slice(0, 5)}${(Number(c[5]) + 1) % 10}`;
    expect(await verify(wrong)).toEqual({ status: 400, json: { error: "wrong" } });
    expect(await verify("12ab")).toEqual({ status: 400, json: { error: "invalid" } });
    expect(accountLoginFor).not.toHaveBeenCalled();
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("says expired for an old code", async () => {
    const old = await codeStore.issueAccountCode(TOKEN, EMAIL, new Date(Date.now() - 2 * CODE_TTL_MS));
    expect(await verify(old)).toEqual({ status: 400, json: { error: "expired" } });
    expect(accountLoginFor).not.toHaveBeenCalled();
  });

  it("refuses a code made for another sign-up", async () => {
    expect(await verify(await codeStore.issueAccountCode(OTHER, EMAIL))).toEqual({ status: 400, json: { error: "wrong" } });
    expect(accountLoginFor).not.toHaveBeenCalled();
  });

  it("refuses an unpaid or cancelled sign-up", async () => {
    loadAccountRow.mockResolvedValueOnce({ ...paid, status: "review" });
    expect(await verify(await good())).toEqual({ status: 409, json: { error: "not_paid" } });
    loadAccountRow.mockResolvedValueOnce({ ...paid, status: "cancelled" });
    expect((await verify(await good())).status).toBe(404);
    expect(accountLoginFor).not.toHaveBeenCalled();
  });

  it("answers taken, before signing in, when the sign-up is linked to another account", async () => {
    loadAccountRow.mockResolvedValue({ ...paid, userId: "someone-else" });
    expect(await verify(await good())).toEqual({ status: 409, json: { error: "taken" } });
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(linkRegistrationToUser).not.toHaveBeenCalled();
  });

  it("answers linked_discord, making no account, when a Discord account with another email holds the sign-up", async () => {
    loadAccountRow.mockResolvedValue({ ...paid, userId: "discord-acct" });
    heldElsewhere.mockResolvedValue("linked_discord");
    expect(await verify(await good())).toEqual({ status: 409, json: { error: "linked_discord" } });
    expect(heldElsewhere.mock.calls[0]).toEqual([["discord-acct"], EMAIL]);
    expect(accountLoginFor).not.toHaveBeenCalled();
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("doesn't ask who holds a sign-up nobody holds", async () => {
    await verify(await good());
    expect(heldElsewhere).not.toHaveBeenCalled();
  });

  it("signs back in when the sign-up is already this account's", async () => {
    loadAccountRow.mockResolvedValue({ ...paid, userId: "user-1" });
    expect((await verify(await good())).status).toBe(200);
  });

  it("answers taken when another account wins the link race", async () => {
    linkRegistrationToUser.mockResolvedValue(false);
    expect(await verify(await good())).toEqual({ status: 409, json: { error: "taken" } });
  });

  it("counts every try per sign-up and per network, and stops at the limit", async () => {
    await verify(await good());
    expect(checkRateLimit.mock.calls.map((c) => c[1])).toEqual([8, 150]);
    checkRateLimit.mockResolvedValueOnce({ allowed: false }).mockResolvedValueOnce({ allowed: true });
    expect(await verify(await good())).toEqual({ status: 429, json: { error: "rate_limited" } });
    expect(loadAccountRow).toHaveBeenCalledTimes(1);
  });

  it("refuses another site", async () => {
    expect((await verify(await good(), { origin: "https://evil.example" })).status).toBe(403);
    expect(checkRateLimit).not.toHaveBeenCalled();
  });

  it("reports a failed sign-in without linking", async () => {
    verifyOtp.mockResolvedValue({ error: { message: "bad token" } });
    expect(await verify(await good())).toEqual({ status: 500, json: { error: "error" } });
    expect(linkRegistrationToUser).not.toHaveBeenCalled();
  });
});
