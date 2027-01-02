/** @jest-environment node */
import { giveShiftHighRoles } from "./actions";
import { giveRoles } from "@/lib/discord/shiftHighAdmin";
import { loginAccounts } from "@/lib/supabase/profile-contacts";

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/admin/requireAdmin", () => ({ requireAdmin: async () => ({ id: "admin" }) }));
jest.mock("@/utils/supabase/server", () => ({ createServiceRoleClient: jest.fn() }));
jest.mock("@/lib/supabase/profile-contacts", () => ({ loginAccounts: jest.fn() }));
jest.mock("@/lib/discord/shiftHighAdmin", () => ({
  giveRoles: jest.fn(async () => ({ ok: true })),
  shiftHighRoles: async () => ({ cohort: { id: "900000000000000001" }, teams: [] }),
}));

const student = "11111111-1111-4111-8111-111111111111";
const login = (discordId: string | null) =>
  jest.mocked(loginAccounts).mockResolvedValue(new Map([[student, { email: "s@example.invalid", discordId }]]));

beforeEach(() => jest.mocked(giveRoles).mockClear());

it("gives the role to the Discord the student logged in with", async () => {
  login("100000000000000001");
  await expect(giveShiftHighRoles(student)).resolves.toMatchObject({ ok: true });
  expect(giveRoles).toHaveBeenCalledWith("100000000000000001", ["900000000000000001"]);
});

it("gives nothing when there is no Discord login", async () => {
  login(null);
  await expect(giveShiftHighRoles(student)).resolves.toMatchObject({ ok: false });
  expect(giveRoles).not.toHaveBeenCalled();
});

it("takes a student, not a Discord ID", async () => {
  await expect(giveShiftHighRoles("100000000000000002")).resolves.toMatchObject({ ok: false });
  expect(giveRoles).not.toHaveBeenCalled();
});
