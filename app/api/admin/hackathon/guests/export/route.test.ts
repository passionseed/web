/** @jest-environment node */

import { GET } from "./route";

jest.mock("server-only", () => ({}));

let mockUser: { id: string } | null = null;
let mockRoles: { role: string }[] = [];
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: mockUser }, error: null }) },
    from: () => {
      const q = { select: () => q, eq: () => q, limit: async () => ({ data: mockRoles }) };
      return q;
    },
  }),
}));

const mockList = jest.fn(async () => [
  {
    id: "1", name: "Test Guest", organisation: "Example", guestType: "sponsor", email: "a@example.com", phone: null,
    companions: ["Friend"], photoOk: false, wish: null, checkedInAt: null, createdAt: "2026-12-08T00:00:00Z",
  },
]);
jest.mock("@/lib/supabase/elemental-demo-day-guests", () => ({
  GuestsNotSetUpError: class extends Error {},
  listGuestsForAdmin: () => mockList(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockRoles = [];
});

describe("GET /api/admin/hackathon/guests/export", () => {
  it("refuses a signed-out visitor and never reads the list", async () => {
    const res = await GET();
    expect(res.status).toBe(401);
    expect(mockList).not.toHaveBeenCalled();
  });

  it("refuses a signed-in user who is not an admin", async () => {
    mockUser = { id: "u1" };
    const res = await GET();
    expect(res.status).toBe(401);
    expect(mockList).not.toHaveBeenCalled();
  });

  it("gives an admin the name-tag CSV", async () => {
    mockUser = { id: "u1" };
    mockRoles = [{ role: "admin" }];
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const lines = (await res.text()).replace(/^﻿/, "").trimEnd().split("\r\n");
    expect(lines).toEqual(["name,organisation,tag_type,no_photo", "Test Guest,Example,sponsor,yes", "Friend,Example,sponsor,yes"]);
  });
});
