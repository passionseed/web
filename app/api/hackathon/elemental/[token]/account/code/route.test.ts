/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const loadAccountRow = jest.fn();
const sendAccountCodeEmail = jest.fn();
const checkRateLimit = jest.fn();

jest.mock("@/lib/hackathon/elemental/account-link", () => ({
  loadAccountRow: (...a: unknown[]) => loadAccountRow(...a),
  sendAccountCodeEmail: (...a: unknown[]) => sendAccountCodeEmail(...a),
}));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: (...a: unknown[]) => checkRateLimit(...a) }));

jest.mock("@/lib/hackathon/elemental/account-code-store");
const codeStore = jest.requireMock<typeof import("@/lib/hackathon/elemental/__mocks__/account-code-store")>(
  "@/lib/hackathon/elemental/account-code-store",
);

import { POST } from "./route";

const TOKEN = "a".repeat(32);
const paid = { id: "reg-1", status: "paid", userId: null, contactEmail: "mew@example.com", linkedAt: null };

async function send(token = TOKEN, headers: Record<string, string> = { origin: "http://localhost" }) {
  const req = new NextRequest(`http://localhost/api/hackathon/elemental/${token}/account/code`, { method: "POST", headers });
  const res = await POST(req, { params: Promise.resolve({ token }) });
  return { status: res.status, json: await res.json() };
}

beforeEach(() => {
  jest.clearAllMocks();
  codeStore.resetChallenges();
  process.env.ELEMENTAL_ACCOUNT_CODE_SECRET = "test-secret";
  loadAccountRow.mockResolvedValue(paid);
  checkRateLimit.mockResolvedValue({ allowed: true });
  sendAccountCodeEmail.mockResolvedValue("sent");
});

describe("POST /api/hackathon/elemental/[token]/account/code", () => {
  it("emails a working code to the sign-up's own address and answers with it masked", async () => {
    expect(await send()).toEqual({ status: 200, json: { sent: true, to: "m•••@example.com" } });
    const [to, code] = sendAccountCodeEmail.mock.calls[0];
    expect(to).toBe("mew@example.com");
    await expect(codeStore.consumeAccountCode(TOKEN, "mew@example.com", code)).resolves.toBe("ok");
    // A code works once.
    await expect(codeStore.consumeAccountCode(TOKEN, "mew@example.com", code)).resolves.toBe("expired");
  });

  it("limits per sign-up, per address and per network", async () => {
    await send();
    expect(checkRateLimit).toHaveBeenCalledTimes(3);
    expect(checkRateLimit.mock.calls.map((c) => c[1])).toEqual([3, 5, 60]);
    checkRateLimit.mockResolvedValueOnce({ allowed: true }).mockResolvedValueOnce({ allowed: false }).mockResolvedValueOnce({ allowed: true });
    expect(await send()).toEqual({ status: 429, json: { error: "rate_limited" } });
    expect(sendAccountCodeEmail).toHaveBeenCalledTimes(1);
  });

  it("refuses an unpaid or cancelled sign-up, an unknown token, and another site", async () => {
    loadAccountRow.mockResolvedValueOnce({ ...paid, status: "pending" });
    expect(await send()).toEqual({ status: 409, json: { error: "not_paid" } });
    loadAccountRow.mockResolvedValueOnce({ ...paid, status: "cancelled" });
    expect((await send()).status).toBe(404);
    loadAccountRow.mockResolvedValueOnce(null);
    expect((await send()).status).toBe(404);
    expect((await send("not-a-token")).status).toBe(404);
    expect((await send(TOKEN, { origin: "https://evil.example" })).status).toBe(403);
    expect(sendAccountCodeEmail).not.toHaveBeenCalled();
  });

  it("says so when email can't be sent here", async () => {
    sendAccountCodeEmail.mockResolvedValue("unavailable");
    expect(await send()).toEqual({ status: 503, json: { error: "unavailable" } });
    sendAccountCodeEmail.mockResolvedValue("failed");
    expect(await send()).toEqual({ status: 502, json: { error: "send_failed" } });
  });
});
