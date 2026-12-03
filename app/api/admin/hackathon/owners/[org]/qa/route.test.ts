/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const requireAdmin = jest.fn();
const loadOwnerQa = jest.fn();
const loadTakenQaSessions = jest.fn();
const saveOwnerQa = jest.fn();
const saveQaStaff = jest.fn(async (_org: string, value: object) => ({ ...value, updatedAt: "now" }));
const loadOwnerConfirm = jest.fn();

jest.mock("@/lib/security/route-guards", () => ({
  ...jest.requireActual("@/lib/security/route-guards"),
  requireAdmin: () => requireAdmin(),
}));
jest.mock("@/lib/hackathon/elemental/owner-qa-store", () => ({
  loadOwnerQa: (...a: unknown[]) => loadOwnerQa(...a),
  loadTakenQaSessions: () => loadTakenQaSessions(),
  saveOwnerQa: (...a: unknown[]) => saveOwnerQa(...a),
  saveQaStaff: (org: string, value: object) => saveQaStaff(org, value),
}));
jest.mock("@/lib/hackathon/elemental/owner-confirm-store", () => ({ loadOwnerConfirm: (...a: unknown[]) => loadOwnerConfirm(...a) }));

import { POST } from "./route";

const ORG = "breathe-bkk";

async function post(org: string, body: unknown, headers: Record<string, string> = { origin: "http://localhost" }) {
  const req = new NextRequest(`http://localhost/api/admin/hackathon/owners/${org}/qa`, { method: "POST", headers, body: JSON.stringify(body) });
  const res = await POST(req, { params: Promise.resolve({ org }) });
  return { status: res.status, json: await res.json() };
}

beforeEach(() => {
  jest.clearAllMocks();
  requireAdmin.mockResolvedValue({ ok: true, value: { userId: "admin-1" } });
  loadOwnerQa.mockResolvedValue({ v: 1, org: ORG, element: "air", startsAt: "2026-12-07T14:00:00+07:00", minutes: 60, savedAt: "x" });
  loadTakenQaSessions.mockResolvedValue([{ org: "river-k3f9q", startsAt: "2026-12-08T10:00:00+07:00", minutes: 60 }]);
  loadOwnerConfirm.mockResolvedValue({ element: "air", roles: { mentor: true } });
});

it("saves the host and a cleaned Meet link", async () => {
  const res = await post(ORG, { action: "staff", host: "Pim", meetUrl: "https://meet.google.com/abc-defg-hij?authuser=0" });
  expect(res.status).toBe(200);
  expect(saveQaStaff).toHaveBeenCalledWith(ORG, { host: "Pim", meetUrl: "https://meet.google.com/abc-defg-hij" });
});

it("refuses a link that isn't Google Meet, and an owner with no session", async () => {
  expect((await post(ORG, { action: "staff", host: "Pim", meetUrl: "https://zoom.us/j/1" })).status).toBe(400);
  loadOwnerQa.mockResolvedValue(null);
  expect((await post(ORG, { action: "staff", host: "Pim", meetUrl: "" })).status).toBe(404);
  expect(saveQaStaff).not.toHaveBeenCalled();
});

it("moves a session, also after the owners' deadline, but never onto another one", async () => {
  expect((await post(ORG, { action: "move", date: "2026-12-08", time: "10:30", minutes: 30 })).status).toBe(409);
  expect(saveOwnerQa).not.toHaveBeenCalled();
  const ok = await post(ORG, { action: "move", date: "2026-12-08", time: "11:00", minutes: 30 });
  expect(ok.status).toBe(200);
  expect(saveOwnerQa).toHaveBeenCalledWith(expect.objectContaining({ org: ORG, element: "air", startsAt: "2026-12-08T11:00:00+07:00", minutes: 30, via: "staff" }));
});

it("moves a session for an org with no confirmation if it already has one (from its Q&A link), keeping its name", async () => {
  loadOwnerConfirm.mockResolvedValue(null);
  loadOwnerQa.mockResolvedValue({ v: 1, org: ORG, element: "earth", startsAt: "2026-12-07T14:00:00+07:00", minutes: 60, savedAt: "x", via: "link", name: "Sponsor Co" });
  expect((await post(ORG, { action: "move", date: "2026-12-08", time: "11:00", minutes: 30 })).status).toBe(200);
  expect(saveOwnerQa).toHaveBeenCalledWith(expect.objectContaining({ element: "earth", via: "staff", name: "Sponsor Co" }));
  loadOwnerQa.mockResolvedValue(null);
  expect((await post(ORG, { action: "move", date: "2026-12-08", time: "11:00", minutes: 30 })).status).toBe(404);
});

it("is for staff only, from our own pages", async () => {
  const { NextResponse } = jest.requireActual("next/server");
  requireAdmin.mockResolvedValue({ ok: false, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) });
  expect((await post(ORG, { action: "staff", host: "", meetUrl: "" })).status).toBe(403);
  requireAdmin.mockResolvedValue({ ok: true, value: { userId: "admin-1" } });
  expect((await post(ORG, { action: "staff", host: "", meetUrl: "" }, { origin: "https://evil.example" })).status).toBe(403);
  expect((await post("../etc", { action: "staff", host: "", meetUrl: "" })).status).toBe(404);
  expect((await post(ORG, { action: "nope" })).status).toBe(400);
  expect(saveQaStaff).not.toHaveBeenCalled();
});
