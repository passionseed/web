/** @jest-environment node */
import { NextResponse } from "next/server";

import { GET } from "./route";
import { requireAdmin } from "@/lib/security/route-guards";
import { listShiftHighInterest } from "@/lib/shift/highInterestStore";

jest.mock("@/lib/security/route-guards", () => ({
  requireAdmin: jest.fn(),
  safeServerError: jest.fn((message: string) => NextResponse.json({ error: message }, { status: 500 })),
}));
jest.mock("@/lib/shift/highInterestStore", () => ({ listShiftHighInterest: jest.fn() }));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn(() => ({})) }));

beforeEach(() => jest.clearAllMocks());

test.each([
  [401, "Unauthorized"],
  [403, "Forbidden"],
])("%i for someone who is not an admin, and nothing is read", async (status, error) => {
  (requireAdmin as jest.Mock).mockResolvedValue({ ok: false, response: NextResponse.json({ error }, { status }) });
  const res = await GET();
  expect(res.status).toBe(status);
  expect(await res.json()).toEqual({ error });
  expect(listShiftHighInterest).not.toHaveBeenCalled();
});

test("an admin gets the rows and the total", async () => {
  (requireAdmin as jest.Mock).mockResolvedValue({ ok: true, value: {} });
  const rows = [{ id: "2" }, { id: "1" }];
  (listShiftHighInterest as jest.Mock).mockResolvedValue({ rows, total: 2 });
  const res = await GET();
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ interest: rows, total: 2 });
});

test("500 when the read fails", async () => {
  (requireAdmin as jest.Mock).mockResolvedValue({ ok: true, value: {} });
  (listShiftHighInterest as jest.Mock).mockRejectedValue(new Error("boom"));
  const res = await GET();
  expect(res.status).toBe(500);
});
