import {
  checkOwnerConfirm,
  ownerConfirmKey,
  ownerConfirmMessage,
  ownerRolesSummary,
  parseOwnerConfirmRecord,
  type OwnerConfirmRecord,
} from "../owner-confirm";

const base = { name: "สมชาย ใจดี", title: "เลขานุการ", credit: "สภาลมหายใจกรุงเทพฯ", email: "owner@example.org", agree: true };

describe("checkOwnerConfirm", () => {
  it("accepts a clip-only owner and trims the text", () => {
    const r = checkOwnerConfirm({ ...base, name: "  สมชาย   ใจดี ", roles: { clip: true } });
    expect(r).toEqual({
      ok: true,
      value: { ...base, agree: undefined, name: "สมชาย ใจดี", roles: { clip: true, judge: false, demoDay: false, mentor: false } },
    } as unknown);
  });

  it("needs a name, a credit, the agree tick and at least one role", () => {
    expect(checkOwnerConfirm({ ...base, name: "", roles: { clip: true } })).toMatchObject({ ok: false });
    expect(checkOwnerConfirm({ ...base, credit: " ", roles: { clip: true } })).toMatchObject({ ok: false });
    expect(checkOwnerConfirm({ ...base, agree: false, roles: { clip: true } })).toMatchObject({ ok: false });
    expect(checkOwnerConfirm({ ...base, roles: { clip: false, judge: false, mentor: false } })).toEqual({ ok: false, error: "เลือกอย่างน้อย 1 อย่าง" });
  });

  it("needs a real email, and stores it trimmed and lowercased", () => {
    expect(checkOwnerConfirm({ ...base, email: "", roles: { clip: true } })).toEqual({ ok: false, error: "ใส่อีเมลของคุณ" });
    expect(checkOwnerConfirm({ ...base, email: "not-an-email", roles: { clip: true } })).toEqual({ ok: false, error: "อีเมลไม่ถูกต้อง" });
    const r = checkOwnerConfirm({ ...base, email: "  Owner@Example.ORG ", roles: { clip: true } });
    expect(r.ok && r.value.email).toBe("owner@example.org");
  });

  it("accepts mentor on its own", () => {
    const r = checkOwnerConfirm({ ...base, roles: { mentor: true } });
    expect(r.ok && r.value.roles).toEqual({ clip: false, judge: false, demoDay: false, mentor: true });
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
    email: "owner@example.org",
    roles: { clip: true, judge: true, demoDay: true, mentor: true },
    terms: ["ไม่มีค่าใช้จ่ายทั้งสองฝ่าย"],
    savedAt: "2026-11-30T07:00:00.000Z",
  };

  it("round-trips a stored record and rejects junk", () => {
    expect(parseOwnerConfirmRecord(JSON.parse(JSON.stringify(record)))).toEqual(record);
    expect(parseOwnerConfirmRecord({ v: 2 })).toBeNull();
    // Saved before the email field existed: still readable, with no email.
    const { email: _email, ...older } = record;
    expect(parseOwnerConfirmRecord(older)).toEqual({ ...record, email: "" });
    expect(parseOwnerConfirmRecord("nope")).toBeNull();
  });

  it("reads back a new email waiting for its link, and drops one that isn't an email", () => {
    const waiting = { ...record, pendingEmail: "new@example.org" };
    expect(parseOwnerConfirmRecord(JSON.parse(JSON.stringify(waiting)))).toEqual(waiting);
    expect(parseOwnerConfirmRecord({ ...record, pendingEmail: "nope" })).toEqual(record);
  });

  it("keys sort by time under the org's _confirm folder", () => {
    const a = ownerConfirmKey("breathe-bkk", "abc", new Date(1000));
    const b = ownerConfirmKey("breathe-bkk", "abc", new Date(2000));
    expect(a).toBe("elemental-owners/breathe-bkk/_confirm/1000_abc.json");
    expect([b, a].sort()).toEqual([a, b]);
  });

  it("summarises roles for the page and the team ping", () => {
    expect(ownerRolesSummary(record.roles)).toEqual(["คลิปเล่าโจทย์", "ร่วมตัดสิน และมา Demo Day", "Mentor ให้ทีมน้อง ๆ"]);
    const msg = ownerConfirmMessage(record, true);
    expect(msg).toContain("**breathe-bkk** (air) updated their owner confirmation");
    expect(msg).toContain("judge ✓ + Demo Day");
    expect(msg).toContain("mentor ✓");
  });
});
