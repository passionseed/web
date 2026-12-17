/** @jest-environment node */
import { NextResponse } from "next/server";

import { GET, PATCH } from "./route";
import { requireAdmin } from "@/lib/security/route-guards";
import { listShiftHighInterest, setShiftHighInterestStatus } from "@/lib/shift/highInterestStore";
import { listRfwFunnelRows } from "@/lib/supabase/rfw-funnel";

jest.mock("@/lib/security/route-guards", () => ({
  requireAdmin: jest.fn(),
  safeServerError: jest.fn((message: string) => NextResponse.json({ error: message }, { status: 500 })),
}));
jest.mock("@/lib/shift/highInterestStore", () => ({
  ...jest.requireActual("@/lib/shift/highInterestStore"),
  listShiftHighInterest: jest.fn(),
  setShiftHighInterestStatus: jest.fn(),
}));
jest.mock("@/lib/supabase/rfw-funnel", () => ({ listRfwFunnelRows: jest.fn() }));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn(() => ({})) }));

const ID = "0b6c3a4e-1d2f-4a5b-9c8d-7e6f5a4b3c2d";

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

function patch(body: unknown, origin = "http://localhost") {
  return new Request("http://localhost/api/admin/shift/high-interest", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", origin },
    body: JSON.stringify(body),
  });
}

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

test("an admin gets the rows, the total and the funnel", async () => {
  (requireAdmin as jest.Mock).mockResolvedValue({ ok: true, value: {} });
  const rows = [{ id: "2", status: "paid", utm_source: "ig" }, { id: "1" }];
  (listShiftHighInterest as jest.Mock).mockResolvedValue({ rows, total: 2 });
  (listRfwFunnelRows as jest.Mock).mockResolvedValue([]);
  const res = await GET();
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body).toMatchObject({ interest: rows, total: 2 });
  expect(body.funnel.stages.find((s: { key: string }) => s.key === "paid").people).toBe(1);
});

test("the list still loads when the funnel can't be read", async () => {
  (requireAdmin as jest.Mock).mockResolvedValue({ ok: true, value: {} });
  (listShiftHighInterest as jest.Mock).mockResolvedValue({ rows: [], total: 0 });
  (listRfwFunnelRows as jest.Mock).mockRejectedValue(new Error("boom"));
  const res = await GET();
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ interest: [], total: 0, funnel: null });
});

test("500 when the read fails", async () => {
  (requireAdmin as jest.Mock).mockResolvedValue({ ok: true, value: {} });
  (listShiftHighInterest as jest.Mock).mockRejectedValue(new Error("boom"));
  const res = await GET();
  expect(res.status).toBe(500);
});

describe("PATCH", () => {
  beforeEach(() => (requireAdmin as jest.Mock).mockResolvedValue({ ok: true, value: {} }));

  test("an admin marks a sign-up paid", async () => {
    (setShiftHighInterestStatus as jest.Mock).mockResolvedValue(true);
    const res = await PATCH(patch({ id: ID, status: "paid" }));
    expect(res.status).toBe(200);
    expect(setShiftHighInterestStatus).toHaveBeenCalledWith({}, ID, "paid");
  });

  test("400 for an unknown status or a bad id", async () => {
    expect((await PATCH(patch({ id: ID, status: "vip" }))).status).toBe(400);
    expect((await PATCH(patch({ id: "1", status: "paid" }))).status).toBe(400);
    expect(setShiftHighInterestStatus).not.toHaveBeenCalled();
  });

  test("403 from another site", async () => {
    expect((await PATCH(patch({ id: ID, status: "paid" }, "https://evil.example"))).status).toBe(403);
  });

  test("404 when no row has that id", async () => {
    (setShiftHighInterestStatus as jest.Mock).mockResolvedValue(false);
    expect((await PATCH(patch({ id: ID, status: "paid" }))).status).toBe(404);
  });
});
