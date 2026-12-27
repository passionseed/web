import { pickParentReminders, type ParentReminderRow } from "../parent-reminder";

function row(over: Partial<ParentReminderRow>): ParentReminderRow {
  return {
    id: "m",
    nickname: "มิว",
    full_name: "ตัวอย่าง ทดสอบ",
    age: 16,
    parent_email: "parent@example.com",
    parent_consented_at: null,
    parent_declined_at: null,
    parent_withdrawn_at: null,
    parent_offline_consent_at: null,
    registration_status: "paid",
    ...over,
  };
}

describe("pickParentReminders: only parents who never answered (Big, 2026-12-06)", () => {
  it("emails a paid minor's parent who hasn't answered", () => {
    expect(pickParentReminders([row({ id: "a" })]).send.map((r) => r.id)).toEqual(["a"]);
  });

  it("never emails a parent who agreed, declined, withdrew or signed by LINE, an adult, or an unpaid sign-up", () => {
    const pick = pickParentReminders([
      row({ parent_consented_at: "2026-12-05T00:00:00Z" }),
      row({ parent_declined_at: "2026-12-05T00:00:00Z" }),
      row({ parent_consented_at: "2026-12-04T00:00:00Z", parent_withdrawn_at: "2026-12-05T00:00:00Z" }),
      row({ parent_offline_consent_at: "2026-12-05T00:00:00Z" }),
      row({ age: 20 }),
      row({ registration_status: "pending" }),
    ]);
    expect(pick.send).toEqual([]);
    expect(pick.skipped).toEqual({ agreed: 1, declined: 1, withdrawn: 1, agreed_offline: 1, not_needed: 1 });
  });

  it("counts a minor with no parent address apart, for LINE", () => {
    const pick = pickParentReminders([row({ parent_email: null }), row({ parent_email: "" })]);
    expect(pick.send).toEqual([]);
    expect(pick.noAddress).toBe(2);
  });
});
