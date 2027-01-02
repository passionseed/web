/** @jest-environment node */
import { saveGrade } from "@/app/me/actions";

const getUser = jest.fn();
const updateUser = jest.fn();
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/utils/supabase/server", () => ({ createClient: jest.fn(async () => ({ auth: { getUser: () => getUser(), updateUser: (x: unknown) => updateUser(x) } })) }));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2027-01-02T12:00:00+07:00") });
  jest.spyOn(console, "error").mockImplementation(() => {});
  getUser.mockResolvedValue({ data: { user: { id: "u" } } });
  updateUser.mockResolvedValue({ error: null });
});
afterEach(() => jest.useRealTimers());

test.each([["m6", 70], ["m5", 71], ["m4", 72], ["other", "other"]])("%s is saved as %s, and nothing else", async (grade, year) => {
  expect(await saveGrade(grade)).toEqual({ ok: true });
  expect(updateUser).toHaveBeenCalledWith({ data: { tcas_year: year } });
});

test("anything that isn't a grade is refused before the account is touched", async () => {
  for (const odd of ["m3", 70, null, undefined, { m6: 1 }, "__proto__"]) expect(await saveGrade(odd)).toEqual({ ok: false });
  expect(updateUser).not.toHaveBeenCalled();
});

test("signed out, refused by the server, or unreachable: says it did not save", async () => {
  getUser.mockResolvedValueOnce({ data: { user: null } });
  expect(await saveGrade("m6")).toEqual({ ok: false });
  expect(updateUser).not.toHaveBeenCalled();
  updateUser.mockResolvedValueOnce({ error: { code: "x" } });
  expect(await saveGrade("m6")).toEqual({ ok: false });
  updateUser.mockRejectedValueOnce(new Error("down"));
  expect(await saveGrade("m6")).toEqual({ ok: false });
});
