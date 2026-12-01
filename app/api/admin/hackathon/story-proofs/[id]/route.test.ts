/**
 * @jest-environment node
 */
import { NextRequest, NextResponse } from "next/server";

const approveStoryProof = jest.fn();
const revokeStoryProof = jest.fn();
const forgetBoard = jest.fn();
const requireAdmin = jest.fn();

jest.mock("@/lib/security/route-guards", () => ({
  requireAdmin: () => requireAdmin(),
  safeServerError: jest.fn(() => NextResponse.json({ error: "Server error" }, { status: 500 })),
}));
jest.mock("@/lib/supabase/hackathon-story-proofs", () => ({
  approveStoryProof: (...a: unknown[]) => approveStoryProof(...a),
  revokeStoryProof: (...a: unknown[]) => revokeStoryProof(...a),
}));
jest.mock("@/lib/supabase/hackathon-leaderboard", () => ({ forgetBoard: (...a: unknown[]) => forgetBoard(...a) }));

import { POST } from "./route";

const ID = "11111111-1111-4111-8111-111111111111";
const SEEN = "2026-12-02T02:00:00.123456+00:00";

function post(body: unknown, { origin = "http://localhost", id = ID }: { origin?: string; id?: string } = {}) {
  const req = new NextRequest(`http://localhost/api/admin/hackathon/story-proofs/${id}`, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", origin },
  });
  return POST(req, { params: Promise.resolve({ id }) });
}

beforeEach(() => {
  jest.clearAllMocks();
  requireAdmin.mockResolvedValue({ ok: true, value: { userId: "admin-1" } });
  approveStoryProof.mockResolvedValue("approved");
  revokeStoryProof.mockResolvedValue("revoked");
});

it("lets staff approve the screenshot they looked at, and refreshes the board", async () => {
  const res = await post({ action: "approve", uploadedAt: SEEN });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, result: "approved" });
  expect(approveStoryProof).toHaveBeenCalledWith(ID, "admin-1", SEEN);
  expect(forgetBoard).toHaveBeenCalledWith("elemental-2026");
});

it("won't approve without knowing which screenshot staff saw", async () => {
  const res = await post({ action: "approve" });
  expect(res.status).toBe(400);
  expect(approveStoryProof).not.toHaveBeenCalled();
});

it("says so when the student uploaded a new screenshot since, or it was rejected a moment ago", async () => {
  approveStoryProof.mockResolvedValueOnce("changed");
  let res = await post({ action: "approve", uploadedAt: SEEN });
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({ error: "changed" });

  approveStoryProof.mockResolvedValueOnce("revoked");
  res = await post({ action: "approve", uploadedAt: SEEN });
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({ error: "revoked" });
  expect(forgetBoard).not.toHaveBeenCalled();
});

it("rejects or revokes (the screenshot is deleted), with or without the time staff saw", async () => {
  let res = await post({ action: "revoke", uploadedAt: SEEN });
  expect(res.status).toBe(200);
  expect(revokeStoryProof).toHaveBeenLastCalledWith(ID, "admin-1", SEEN);
  res = await post({ action: "revoke" });
  expect(res.status).toBe(200);
  expect(revokeStoryProof).toHaveBeenLastCalledWith(ID, "admin-1", undefined);
  expect(forgetBoard).toHaveBeenCalledTimes(2);
});

it("is staff only, same site only", async () => {
  expect((await post({ action: "approve", uploadedAt: SEEN }, { origin: "https://evil.example" })).status).toBe(403);
  requireAdmin.mockResolvedValueOnce({ ok: false, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) });
  expect((await post({ action: "approve", uploadedAt: SEEN })).status).toBe(403);
  expect(approveStoryProof).not.toHaveBeenCalled();
});

it("404s a bad id or a proof that's gone, and 500s without leaking the error", async () => {
  expect((await post({ action: "approve", uploadedAt: SEEN }, { id: "nope" })).status).toBe(404);
  approveStoryProof.mockResolvedValueOnce("not_found");
  expect((await post({ action: "approve", uploadedAt: SEEN })).status).toBe(404);
  approveStoryProof.mockRejectedValueOnce(new Error("column approved_at does not exist"));
  const res = await post({ action: "approve", uploadedAt: SEEN });
  expect(res.status).toBe(500);
  expect(JSON.stringify(await res.json())).not.toContain("approved_at");
});
