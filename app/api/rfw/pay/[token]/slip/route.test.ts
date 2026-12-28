/** @jest-environment node */
import { NextRequest } from "next/server";

import { POST } from "./route";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { ROUND_DISCORD_INVITE } from "@/lib/shift/discordInvite";
import { getPayByToken, recordRfwSlip } from "@/lib/shift/highInterestStore";
import { notifyRfwSlip } from "@/lib/shift/notifyRfw";

jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: jest.fn() }));
jest.mock("@/lib/shift/highInterestStore", () => ({
  ...jest.requireActual("@/lib/shift/highInterestStore"),
  getPayByToken: jest.fn(),
  recordRfwSlip: jest.fn(),
}));
jest.mock("@/lib/shift/notifyRfw", () => ({ notifyRfwSlip: jest.fn() }));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn(() => ({})) }));

const TOKEN = "abcdefghijklmnopqrstuvwxyz012345";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);

function upload(bytes: Uint8Array<ArrayBuffer> | null, origin = "http://localhost") {
  const form = new FormData();
  if (bytes) form.append("slip", new File([bytes], "slip.png", { type: "image/png" }));
  return POST(
    new NextRequest(`http://localhost/api/rfw/pay/${TOKEN}/slip`, { method: "POST", body: form, headers: { origin } }),
    { params: Promise.resolve({ token: TOKEN }) },
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  (checkRateLimit as jest.Mock).mockResolvedValue({ allowed: true });
  (getPayByToken as jest.Mock).mockResolvedValue({ id: "row-1", firstName: "x", status: "new", slipUploadedAt: null });
  (recordRfwSlip as jest.Mock).mockResolvedValue(true);
});

test("stores a slip for staff to check, pings the team, and answers with the Discord invite", async () => {
  const res = await upload(PNG);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, status: "slip_sent", discordUrl: ROUND_DISCORD_INVITE });
  expect(recordRfwSlip).toHaveBeenCalledWith({}, "row-1", expect.any(File), "png", "image/png");
  expect(notifyRfwSlip).toHaveBeenCalled();
});

test("404 for an unknown pay link", async () => {
  (getPayByToken as jest.Mock).mockResolvedValue(null);
  expect((await upload(PNG)).status).toBe(404);
  expect(recordRfwSlip).not.toHaveBeenCalled();
});

test("409 once the sign-up is paid, free or declined", async () => {
  (getPayByToken as jest.Mock).mockResolvedValue({ id: "row-1", firstName: "x", status: "paid", slipUploadedAt: null });
  expect((await upload(PNG)).status).toBe(409);
  expect(recordRfwSlip).not.toHaveBeenCalled();
});

test("400 for a file that isn't an image, whatever its label", async () => {
  expect((await upload(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).status).toBe(400);
  expect((await upload(null)).status).toBe(400);
  expect(recordRfwSlip).not.toHaveBeenCalled();
});

test("429 when the link or the address sent too many", async () => {
  (checkRateLimit as jest.Mock).mockResolvedValueOnce({ allowed: false }).mockResolvedValueOnce({ allowed: true });
  expect((await upload(PNG)).status).toBe(429);
});

test("403 from another site", async () => {
  expect((await upload(PNG, "https://evil.example")).status).toBe(403);
});
