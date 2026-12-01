/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const approveOwnerOrg = jest.fn();
const requireAdmin = jest.fn();

jest.mock("@/lib/hackathon/elemental/owner-register-store", () => ({
  approveOwnerOrg: (...args: unknown[]) => approveOwnerOrg(...args),
}));
jest.mock("@/lib/security/route-guards", () => ({
  ...jest.requireActual("@/lib/security/route-guards"),
  requireAdmin: () => requireAdmin(),
}));

import { POST } from "./route";

async function post(org: string, headers: Record<string, string> = { origin: "http://localhost" }) {
  const req = new NextRequest(`http://localhost/api/admin/hackathon/owners/${org}/approve`, { method: "POST", headers });
  const res = await POST(req, { params: Promise.resolve({ org }) });
  return { status: res.status, json: await res.json() };
}

beforeEach(() => {
  jest.clearAllMocks();
  requireAdmin.mockResolvedValue({ ok: true, value: { userId: "admin-1" } });
  approveOwnerOrg.mockResolvedValue("approved");
});

it("approves a self-registered org", async () => {
  expect(await post("river-k3f9q")).toEqual({ status: 200, json: { ok: true, result: "approved" } });
  expect(approveOwnerOrg).toHaveBeenCalledWith("river-k3f9q");
});

it("answers 404 for an org that didn't register itself, or isn't an org", async () => {
  approveOwnerOrg.mockResolvedValue("not_self_registered");
  expect((await post("breathe-bkk")).status).toBe(404);
  expect((await post("../etc")).status).toBe(404);
});

it("is for staff only, from our own pages", async () => {
  const { NextResponse } = jest.requireActual("next/server");
  requireAdmin.mockResolvedValue({ ok: false, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) });
  expect((await post("river-k3f9q")).status).toBe(403);
  requireAdmin.mockResolvedValue({ ok: true, value: { userId: "admin-1" } });
  expect((await post("river-k3f9q", { origin: "https://evil.example" })).status).toBe(403);
  expect(approveOwnerOrg).not.toHaveBeenCalled();
});
