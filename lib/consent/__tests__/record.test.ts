/** @jest-environment node */
import { missingConsent, saveConsent } from "../record";
import { APPROVED_GUARDIAN, bornYearsAgo, fakeSupabase, type FakeRecord } from "../fakeSupabase.fixtures";

const NOTHING = { birthDate: false, guardian: false };
const GUARDIAN = { phone: "080-000-0000", relationship: "แม่", approved: true };

const missing = (record: FakeRecord) => missingConsent(fakeSupabase(record).client, "user-1");

describe("missingConsent", () => {
  it("asks a new account for a birth date first", async () => {
    expect(await missing({})).toEqual({ birthDate: true, guardian: false });
  });

  it("asks again for a birth date nobody can have", async () => {
    expect(await missing({ dateOfBirth: bornYearsAgo(2) })).toEqual({ birthDate: true, guardian: false });
    expect(await missing({ dateOfBirth: "not a date" })).toEqual({ birthDate: true, guardian: false });
  });

  it("asks an 18 year old for a parent, and a 19 year old for nothing", async () => {
    expect(await missing({ dateOfBirth: bornYearsAgo(18) })).toEqual({ birthDate: false, guardian: true });
    expect(await missing({ dateOfBirth: bornYearsAgo(19) })).toEqual(NOTHING);
  });

  it("asks for nothing once a parent approved", async () => {
    expect(await missing({ dateOfBirth: bornYearsAgo(16), guardian: APPROVED_GUARDIAN })).toEqual(NOTHING);
  });

  it("doesn't count a parent's details without the approval", async () => {
    const guardian = { ...APPROVED_GUARDIAN, consent_confirmed_at: null };
    expect(await missing({ dateOfBirth: bornYearsAgo(16), guardian })).toEqual({ birthDate: false, guardian: true });
  });

  it.each([{ roles: ["instructor"] }, { roles: ["admin"] }, { hackathon: true }])("never asks %p", async (record) => {
    expect(await missing(record)).toEqual(NOTHING);
  });

  it("asks a mentor or TA, who may be a student", async () => {
    expect(await missing({ roles: ["TA"] })).toEqual({ birthDate: true, guardian: false });
  });

  it("throws when the record can't be read, so it never reads as a yes", async () => {
    await expect(missing({ failRead: true })).rejects.toBeTruthy();
  });
});

describe("saveConsent", () => {
  async function save(record: FakeRecord, input: Parameters<typeof saveConsent>[2]) {
    const { client, writes } = fakeSupabase(record);
    return { outcome: await saveConsent(client, "user-1", input), writes };
  }

  it("saves an adult's birth date and nothing else", async () => {
    const { outcome, writes } = await save({}, { dateOfBirth: bornYearsAgo(20) });
    expect(outcome).toEqual({ ok: true });
    expect(writes).toEqual([{ table: "profiles", values: expect.objectContaining({ date_of_birth: bornYearsAgo(20) }) }]);
    expect(writes[0].values).not.toHaveProperty("is_onboarded");
  });

  it("turns a Buddhist Era year into a Gregorian one", async () => {
    const gregorian = bornYearsAgo(20);
    const buddhist = `${Number(gregorian.slice(0, 4)) + 543}${gregorian.slice(4)}`;
    const { writes } = await save({}, { dateOfBirth: buddhist });
    expect(writes[0].values.date_of_birth).toBe(gregorian);
  });

  it("saves a minor's birth date together with the parent's approval", async () => {
    const { outcome, writes } = await save({}, { dateOfBirth: bornYearsAgo(16), guardian: GUARDIAN });
    expect(outcome).toEqual({ ok: true });
    expect(writes.map((w) => w.table)).toEqual(["profiles", "profile_guardian_consents"]);
    expect(writes[1].values).toMatchObject({ user_id: "user-1", guardian_phone: "080-000-0000", guardian_relationship: "แม่" });
    expect(writes[1].values.consent_confirmed_at).toEqual(expect.any(String));
  });

  it.each([
    undefined,
    { ...GUARDIAN, approved: false },
    { ...GUARDIAN, phone: "123" },
    { ...GUARDIAN, phone: "mother mother" },
    { ...GUARDIAN, relationship: " " },
  ])("saves nothing for a minor when the parent part is %p", async (guardian) => {
    const { outcome, writes } = await save({}, { dateOfBirth: bornYearsAgo(16), guardian });
    expect(outcome).toEqual({ ok: false, reason: "invalid_guardian" });
    expect(writes).toEqual([]);
  });

  it.each(["", "2999-01-01", "hello"])("saves nothing for the birth date %p", async (dateOfBirth) => {
    const { outcome, writes } = await save({}, { dateOfBirth });
    expect(outcome).toEqual({ ok: false, reason: "invalid_birth_date" });
    expect(writes).toEqual([]);
  });

  it("keeps a minor's birth date on record when they answer with an older one", async () => {
    const { outcome, writes } = await save({ dateOfBirth: bornYearsAgo(15) }, { dateOfBirth: bornYearsAgo(30) });
    expect(outcome).toEqual({ ok: false, reason: "invalid_guardian" });
    expect(writes).toEqual([]);
  });

  it.each([{ failSave: true }, { noProfile: true }])("says so when the save fails: %p", async (record) => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const { outcome } = await save(record, { dateOfBirth: bornYearsAgo(20) });
    expect(outcome).toEqual({ ok: false, reason: "save_failed" });
    error.mockRestore();
  });
});
