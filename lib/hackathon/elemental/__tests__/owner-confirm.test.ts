import {
  checkOwnerConfirm,
  ownerConfirmKey,
  ownerConfirmMessage,
  ownerRolesSummary,
  parseOwnerConfirmRecord,
  type OwnerConfirmRecord,
} from "../owner-confirm";

const base = { name: "สมชาย ใจดี", title: "เลขานุการ", credit: "สภาลมหายใจกรุงเทพฯ", agree: true };

describe("checkOwnerConfirm", () => {
  it("accepts a clip-only owner and trims the text", () => {
    const r = checkOwnerConfirm({ ...base, name: "  สมชาย   ใจดี ", roles: { clip: true } });
    expect(r).toEqual({
      ok: true,
      value: { ...base, agree: undefined, name: "สมชาย ใจดี", roles: { clip: true, judge: false, demoDay: false, mentorDays: [], mentorTime: "" } },
    } as unknown);
  });

  it("needs a name, a credit, the agree tick and at least one role", () => {
    expect(checkOwnerConfirm({ ...base, name: "", roles: { clip: true } })).toMatchObject({ ok: false });
    expect(checkOwnerConfirm({ ...base, credit: " ", roles: { clip: true } })).toMatchObject({ ok: false });
    expect(checkOwnerConfirm({ ...base, agree: false, roles: { clip: true } })).toMatchObject({ ok: false });
    expect(checkOwnerConfirm({ ...base, roles: { clip: false, judge: false, mentorDays: [] } })).toEqual({ ok: false, error: "เลือกอย่างน้อย 1 อย่าง" });
  });

  it("keeps only real mentor days, sorted, and drops the time without days", () => {
    const r = checkOwnerConfirm({ ...base, roles: { mentorDays: ["2026-12-09", "2026-12-06", "2026-12-06"], mentorTime: "19:00 ถึง 20:00" } });
    expect(r.ok && r.value.roles.mentorDays).toEqual(["2026-12-06", "2026-12-09"]);
    expect(checkOwnerConfirm({ ...base, roles: { mentorDays: ["2026-12-10"] } })).toEqual({ ok: false, error: "วันที่ไม่ถูกต้อง" });
    const noDays = checkOwnerConfirm({ ...base, roles: { clip: true, mentorTime: "19:00" } });
    expect(noDays.ok && noDays.value.roles.mentorTime).toBe("");
  });

  it("counts Demo Day only for a judge", () => {
    const r = checkOwnerConfirm({ ...base, roles: { clip: true, demoDay: true } });
    expect(r.ok && r.value.roles.demoDay).toBe(false);
  });

  it("rejects text that's too long or not text", () => {
    expect(checkOwnerConfirm({ ...base, name: "x".repeat(121), roles: { clip: true } })).toMatchObject({ ok: false });
    expect(checkOwnerConfirm({ ...base, name: 42, roles: { clip: true } })).toMatchObject({ ok: false });
  });
});

describe("records", () => {
  const record: OwnerConfirmRecord = {
    v: 1,
    org: "breathe-bkk",
    element: "air",
    name: "สมชาย ใจดี",
    title: "",
    credit: "สภาลมหายใจกรุงเทพฯ",
    roles: { clip: true, judge: true, demoDay: true, mentorDays: ["2026-12-06"], mentorTime: "19:00" },
    terms: ["ไม่มีค่าใช้จ่ายทั้งสองฝ่าย"],
    savedAt: "2026-11-30T07:00:00.000Z",
  };

  it("round-trips a stored record and rejects junk", () => {
    expect(parseOwnerConfirmRecord(JSON.parse(JSON.stringify(record)))).toEqual(record);
    expect(parseOwnerConfirmRecord({ v: 2 })).toBeNull();
    expect(parseOwnerConfirmRecord("nope")).toBeNull();
  });

  it("keys sort by time under the org's _confirm folder", () => {
    const a = ownerConfirmKey("breathe-bkk", "abc", new Date(1000));
    const b = ownerConfirmKey("breathe-bkk", "abc", new Date(2000));
    expect(a).toBe("elemental-owners/breathe-bkk/_confirm/1000_abc.json");
    expect([b, a].sort()).toEqual([a, b]);
  });

  it("summarises roles for the page and the team ping", () => {
    expect(ownerRolesSummary(record.roles)).toEqual(["คลิปเล่าโจทย์", "ร่วมตัดสิน และมา Demo Day", "พี่เลี้ยง อา. 6 ธ.ค. เวลา 19:00"]);
    const msg = ownerConfirmMessage(record, true);
    expect(msg).toContain("**breathe-bkk** (air) updated their owner confirmation");
    expect(msg).toContain("judge ✓ + Demo Day");
    expect(msg).toContain("mentor 06 Dec, 19:00");
  });
});
