/** @jest-environment node */

import { markParentConsentOffline, undoParentConsentOffline } from "./actions";

jest.mock("server-only", () => ({}));
const mockRevalidate = jest.fn();
jest.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => mockRevalidate(...a) }));

let mockAdmin: string | null;
jest.mock("@/lib/security/route-guards", () => ({
  requireAdmin: async () =>
    mockAdmin ? { ok: true, value: { supabase: {}, userId: mockAdmin } } : { ok: false, response: { status: 403 } },
}));

const mockRecord = jest.fn(async (_input: unknown) => true);
const mockClear = jest.fn(async (_id: unknown) => true);
jest.mock("@/lib/supabase/hackathon-research", () => ({
  recordOfflineParentConsent: (input: unknown) => mockRecord(input),
  clearOfflineParentConsent: (id: unknown) => mockClear(id),
}));

const MEMBER = "00000000-0000-4000-8000-000000000001";
const STAFF = "00000000-0000-4000-8000-0000000000aa";
const input = { memberId: MEMBER, via: "line" as const, note: "  แม่ยืนยันในไลน์ 2 ธ.ค.  " };

beforeEach(() => {
  mockAdmin = STAFF;
  mockRecord.mockClear().mockResolvedValue(true);
  mockClear.mockClear().mockResolvedValue(true);
  mockRevalidate.mockClear();
  jest.spyOn(console, "info").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("markParentConsentOffline", () => {
  it("records the trimmed note with the signed-in staff account", async () => {
    expect(await markParentConsentOffline(input)).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenCalledWith({ memberId: MEMBER, via: "line", note: "แม่ยืนยันในไลน์ 2 ธ.ค.", staffUserId: STAFF });
    expect(mockRevalidate).toHaveBeenCalledWith("/admin/hackathon/before-start");
  });

  it("is for admins only", async () => {
    mockAdmin = null;
    expect(await markParentConsentOffline(input)).toEqual({ ok: false, error: "Admins only." });
    expect(mockRecord).not.toHaveBeenCalled();
  });

  it("needs a note and LINE or paper", async () => {
    expect((await markParentConsentOffline({ ...input, note: " " })).ok).toBe(false);
    expect((await markParentConsentOffline({ ...input, via: "email" as never })).ok).toBe(false);
    expect((await markParentConsentOffline({ ...input, memberId: "not-a-uuid" })).ok).toBe(false);
    expect(mockRecord).not.toHaveBeenCalled();
  });

  it("says so when the parent answered on the link in the meantime", async () => {
    mockRecord.mockResolvedValue(false);
    const result = await markParentConsentOffline(input);
    expect(result.ok).toBe(false);
    expect(mockRevalidate).not.toHaveBeenCalled();
  });

  it("returns an error instead of throwing when the database fails", async () => {
    mockRecord.mockRejectedValue(new Error("boom"));
    expect((await markParentConsentOffline(input)).ok).toBe(false);
  });
});

describe("undoParentConsentOffline", () => {
  it("clears it for admins", async () => {
    expect(await undoParentConsentOffline(MEMBER)).toEqual({ ok: true });
    expect(mockClear).toHaveBeenCalledWith(MEMBER);
  });

  it("refuses non-admins and bad ids", async () => {
    expect((await undoParentConsentOffline("x")).ok).toBe(false);
    mockAdmin = null;
    expect((await undoParentConsentOffline(MEMBER)).ok).toBe(false);
    expect(mockClear).not.toHaveBeenCalled();
  });
});
