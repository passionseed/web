/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const claimSlipRef = jest.fn();
const recordSlip = jest.fn();
const verifySlipRdcw = jest.fn();
const uploadSlip = jest.fn();
const checkRateLimit = jest.fn();

jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({
  claimSlipRef: (...args: unknown[]) => claimSlipRef(...args),
  recordSlip: (...args: unknown[]) => recordSlip(...args),
  uploadSlip: (...args: unknown[]) => uploadSlip(...args),
  getRegistrationByToken: jest.fn().mockResolvedValue({
    id: "reg-1",
    status: "pending",
    amountBaht: 199,
    createdAt: "2026-11-23T03:00:00Z",
  }),
}));
jest.mock("@/lib/rdcw/client", () => ({
  rdcwConfigured: () => true,
  verifySlipRdcw: (...args: unknown[]) => verifySlipRdcw(...args),
}));
jest.mock("@/lib/slipok/client", () => ({ verifySlip: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/notify", () => ({ notifyElementalPaid: jest.fn() }));
jest.mock("next/server", () => ({ ...jest.requireActual("next/server"), after: jest.fn() }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: (...args: unknown[]) => checkRateLimit(...args) }));

import { POST } from "./route";

const TOKEN = "a".repeat(32);

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d];

async function send(
  file: File = new File([new Uint8Array(JPEG)], "slip.jpg", { type: "image/jpeg" }),
  headers: Record<string, string> = { origin: "http://localhost" },
) {
  const form = new FormData();
  form.append("slip", file);
  const req = new NextRequest(`http://localhost/api/hackathon/elemental/${TOKEN}/slip`, { method: "POST", body: form, headers });
  const res = await POST(req, { params: Promise.resolve({ token: TOKEN }) });
  return { status: res.status, json: await res.json() };
}

async function upload() {
  return (await send()).json;
}

const paid = { kind: "paid", transRef: "REF1", amount: 199, raw: {} };

beforeEach(() => {
  jest.clearAllMocks();
  recordSlip.mockResolvedValue("saved");
  uploadSlip.mockResolvedValue(undefined);
  checkRateLimit.mockResolvedValue({ allowed: true });
});

it("confirms a slip seen for the first time", async () => {
  verifySlipRdcw.mockResolvedValue(paid);
  claimSlipRef.mockResolvedValue("ours");
  expect(await upload()).toEqual({ result: "paid" });
  expect(claimSlipRef).toHaveBeenCalledWith("REF1", "reg-1", "hackathon:elemental-2026", "rdcw");
  expect(verifySlipRdcw.mock.calls[0][3]).toBe("2026-11-23T03:00:00Z");
});

it("rejects a slip another registration already used", async () => {
  verifySlipRdcw.mockResolvedValue(paid);
  claimSlipRef.mockResolvedValue("taken");
  expect(await upload()).toEqual({ result: "rejected", reason: "duplicate" });
  expect(recordSlip).toHaveBeenCalledWith("reg-1", expect.objectContaining({ status: "pending" }));
});

it("sends the slip to review when the reference check fails", async () => {
  verifySlipRdcw.mockResolvedValue(paid);
  claimSlipRef.mockResolvedValue("unknown");
  expect(await upload()).toEqual({ result: "review" });
});

it("claims the reference of a slip sent to review, so it can't be reused", async () => {
  verifySlipRdcw.mockResolvedValue({ kind: "unverified", transRef: "REF2", detail: "old", raw: {} });
  claimSlipRef.mockResolvedValue("ours");
  expect(await upload()).toEqual({ result: "review" });
  expect(claimSlipRef).toHaveBeenCalledWith("REF2", "reg-1", "hackathon:elemental-2026", "rdcw");
});

describe("before any slip is checked", () => {
  it("refuses an upload from another site", async () => {
    expect((await send(undefined, { origin: "https://evil.example" })).status).toBe(403);
    expect(uploadSlip).not.toHaveBeenCalled();
  });

  it("counts uploads per sign-up and per network, and stops at the limit", async () => {
    await send();
    expect(checkRateLimit.mock.calls).toEqual([
      [expect.stringMatching(/^[0-9a-f]{64}$/), 10],
      [expect.stringMatching(/^[0-9a-f]{64}$/), 30],
    ]);
    checkRateLimit.mockResolvedValueOnce({ allowed: false });
    expect(await send()).toEqual({ status: 429, json: { error: "rate_limited" } });
    expect(uploadSlip).toHaveBeenCalledTimes(1);
    expect(verifySlipRdcw).toHaveBeenCalledTimes(1);
  });

  it("refuses a file that only says it is an image", async () => {
    const fake = new File([new TextEncoder().encode("<html>not a slip</html>")], "slip.jpg", { type: "image/jpeg" });
    expect(await send(fake)).toEqual({ status: 400, json: { error: "file_type" } });
    expect(uploadSlip).not.toHaveBeenCalled();
    expect(verifySlipRdcw).not.toHaveBeenCalled();
  });

  it("refuses other types, empty files and files over the cap", async () => {
    expect((await send(new File([new Uint8Array(JPEG)], "slip.pdf", { type: "application/pdf" }))).json).toEqual({ error: "file_type" });
    expect((await send(new File([], "slip.jpg", { type: "image/jpeg" }))).json).toEqual({ error: "file_size" });
    const big = new File([new Uint8Array(JPEG), new Uint8Array(4 * 1024 * 1024)], "slip.jpg", { type: "image/jpeg" });
    expect((await send(big)).json).toEqual({ error: "file_size" });
    expect(uploadSlip).not.toHaveBeenCalled();
  });

  it("stores a slip as what its bytes say it is", async () => {
    verifySlipRdcw.mockResolvedValue(paid);
    claimSlipRef.mockResolvedValue("ours");
    await send(new File([new Uint8Array(PNG)], "slip.jpg", { type: "image/jpeg" }));
    expect(uploadSlip).toHaveBeenCalledWith(expect.any(File), expect.stringMatching(/^reg-1\/\d+-[0-9a-f]{12}\.png$/), "image/png");
    expect(verifySlipRdcw.mock.calls[0][1]).toBe("slip.png");
  });
});
