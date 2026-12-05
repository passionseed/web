/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const paidRowsForEmail = jest.fn();
const sendAccountCodeEmail = jest.fn();
const checkRateLimit = jest.fn();
const afterQueue: (() => unknown)[] = [];

jest.mock("next/server", () => ({ ...jest.requireActual("next/server"), after: (fn: () => unknown) => afterQueue.push(fn) }));
jest.mock("@/lib/hackathon/elemental/account-link", () => ({
  paidRowsForEmail: (...a: unknown[]) => paidRowsForEmail(...a),
  sendAccountCodeEmail: (...a: unknown[]) => sendAccountCodeEmail(...a),
}));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: (...a: unknown[]) => checkRateLimit(...a) }));

jest.mock("@/lib/hackathon/elemental/account-code-store");
const codeStore = jest.requireMock<typeof import("@/lib/hackathon/elemental/__mocks__/account-code-store")>(
  "@/lib/hackathon/elemental/account-code-store",
);
import { SIGN_IN_SCOPE } from "@/lib/hackathon/elemental/account-code";

import { POST } from "./route";

async function send(payload: unknown, origin = "http://localhost") {
  const req = new NextRequest("http://localhost/api/hackathon/elemental/account/code", { method: "POST", body: JSON.stringify(payload), headers: { origin } });
  const res = await POST(req);
  return { status: res.status, json: await res.json() };
}
const flush = async () => {
  while (afterQueue.length) await afterQueue.shift()!();
};

beforeEach(() => {
  jest.clearAllMocks();
  codeStore.resetChallenges();
  afterQueue.length = 0;
  process.env.ELEMENTAL_ACCOUNT_CODE_SECRET = "test-secret";
  checkRateLimit.mockResolvedValue({ allowed: true });
  paidRowsForEmail.mockResolvedValue([{ id: "reg-1", status: "paid", userId: null, contactEmail: "mew@example.com", linkedAt: null }]);
  sendAccountCodeEmail.mockResolvedValue("sent");
});

describe("POST /api/hackathon/elemental/account/code (home sign-in)", () => {
  it("sends a sign-in code to an address with a paid sign-up, after answering", async () => {
    expect(await send({ email: " Mew@Example.com " })).toEqual({ status: 200, json: { sent: true } });
    expect(sendAccountCodeEmail).not.toHaveBeenCalled();
    await flush();
    expect(paidRowsForEmail).toHaveBeenCalledWith("elemental-2026", "mew@example.com");
    const [to, code] = sendAccountCodeEmail.mock.calls[0];
    expect(to).toBe("mew@example.com");
    await expect(codeStore.consumeAccountCode(SIGN_IN_SCOPE, "mew@example.com", code)).resolves.toBe("ok");
  });

  it("answers the same for an address with no paid sign-up, and sends nothing", async () => {
    paidRowsForEmail.mockResolvedValue([]);
    expect(await send({ email: "nobody@example.com" })).toEqual({ status: 200, json: { sent: true } });
    await flush();
    expect(sendAccountCodeEmail).not.toHaveBeenCalled();
  });

  it("limits per address and per network, with the pay page's limits", async () => {
    await send({ email: "mew@example.com" });
    expect(checkRateLimit.mock.calls.map((c) => c[1])).toEqual([5, 60]);
    checkRateLimit.mockResolvedValueOnce({ allowed: false }).mockResolvedValueOnce({ allowed: true });
    expect(await send({ email: "mew@example.com" })).toEqual({ status: 429, json: { error: "rate_limited" } });
  });

  it("refuses another site and a bad address", async () => {
    expect((await send({ email: "mew@example.com" }, "https://evil.example")).status).toBe(403);
    expect((await send({ email: "nope" })).status).toBe(400);
    await flush();
    expect(paidRowsForEmail).not.toHaveBeenCalled();
  });
});
