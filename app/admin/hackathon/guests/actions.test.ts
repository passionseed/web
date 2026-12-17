/** @jest-environment node */

import { toggleGuestCheckedIn } from "./actions";

jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const mockRequireAdmin = jest.fn(async () => ({ id: "admin" }));
jest.mock("@/lib/admin/requireAdmin", () => ({ requireAdmin: () => mockRequireAdmin() }));
const mockSet = jest.fn(async (..._a: unknown[]) => {});
jest.mock("@/lib/supabase/elemental-demo-day-guests", () => ({ setGuestCheckedIn: (...a: unknown[]) => mockSet(...a) }));

const ID = "3f2b1c3e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";

beforeEach(() => jest.clearAllMocks());

describe("toggleGuestCheckedIn", () => {
  it("stops a non-admin before touching the table", async () => {
    mockRequireAdmin.mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await expect(toggleGuestCheckedIn(ID, true)).rejects.toThrow("NEXT_REDIRECT");
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("ticks and unticks for an admin", async () => {
    expect(await toggleGuestCheckedIn(ID, true)).toEqual({ ok: true });
    expect(mockSet).toHaveBeenLastCalledWith(ID, true);
    await toggleGuestCheckedIn(ID, false);
    expect(mockSet).toHaveBeenLastCalledWith(ID, false);
  });

  it("ignores an id that is not a uuid", async () => {
    expect(await toggleGuestCheckedIn("1; drop table", true)).toEqual({ ok: false });
    expect(mockSet).not.toHaveBeenCalled();
  });
});
