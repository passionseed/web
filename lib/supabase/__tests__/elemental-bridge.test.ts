/** The best-effort island sync never throws and logs no ids. Made-up ids only. */
const mockRpc = jest.fn();
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => ({ rpc: (...a: unknown[]) => mockRpc(...a) }) }));

import { claimIslandConflict, syncElementalMember, syncElementalMemberQuietly } from "@/lib/supabase/elemental-bridge";

const REG = "11111111-1111-4111-8111-111111111111";

beforeEach(() => mockRpc.mockReset());

it("passes the registration id and maps the result", async () => {
  mockRpc.mockResolvedValue({ data: { state: "new", member_id: "m1", joined_team: true }, error: null });
  await expect(syncElementalMember(REG)).resolves.toEqual({ state: "new", memberId: "m1", joinedTeam: true });
  expect(mockRpc).toHaveBeenCalledWith("elemental_sync_member_from_registration", { p_registration_id: REG });
});

it("quietly returns error on a database error (e.g. migration not applied yet)", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
  mockRpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "function not found" } });
  await expect(syncElementalMemberQuietly(REG)).resolves.toBe("error");
  expect(JSON.stringify(log.mock.calls)).not.toContain(REG);
  log.mockRestore();
});

it("quietly returns error when the call itself throws", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
  mockRpc.mockRejectedValue(new Error("network"));
  await expect(syncElementalMemberQuietly(REG)).resolves.toBe("error");
  log.mockRestore();
});

it("warns on a conflict without naming anyone", async () => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
  mockRpc.mockResolvedValue({ data: { state: "conflict", member_id: "m1", joined_team: false }, error: null });
  await expect(syncElementalMemberQuietly(REG)).resolves.toBe("conflict");
  expect(warn).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(warn.mock.calls)).not.toContain(REG);
  warn.mockRestore();
});

describe("claimIslandConflict", () => {
  it("is one conditional update in SQL: true only for the call that set it", async () => {
    mockRpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: false, error: null });
    await expect(claimIslandConflict(REG)).resolves.toBe(true);
    await expect(claimIslandConflict(REG)).resolves.toBe(false);
    expect(mockRpc).toHaveBeenCalledWith("elemental_claim_island_conflict", { p_registration_id: REG });
  });

  it("a database error still lets the ping go (a second ping beats none), and names no id", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    mockRpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "function not found" } });
    await expect(claimIslandConflict(REG)).resolves.toBe(true);
    mockRpc.mockRejectedValue(new Error("network"));
    await expect(claimIslandConflict(REG)).resolves.toBe(true);
    expect(JSON.stringify(log.mock.calls)).not.toContain(REG);
    log.mockRestore();
  });
});
