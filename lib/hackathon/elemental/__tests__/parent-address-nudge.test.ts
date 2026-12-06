import { readFileSync } from "fs";
import path from "path";

import {
  SEND_PARENT_BUTTON_TH,
  parentAddressNudgeContent,
  pickParentAddressNudges,
  type ParentAddressRow,
} from "../parent-address-nudge";
import type { ParentRow } from "../research";

const member = (over: Partial<ParentRow> = {}): ParentRow => ({
  age: 16,
  parent_email: null,
  parent_consented_at: null,
  parent_declined_at: null,
  parent_withdrawn_at: null,
  parent_offline_consent_at: null,
  ...over,
});

const reg = (over: Partial<ParentAddressRow> = {}): ParentAddressRow => ({
  pay_token: "t1",
  status: "paid",
  contact_email: "student@example.com",
  user_id: null,
  members: [member()],
  ...over,
});

describe("pickParentAddressNudges: students whose parent address was never given (Big, 2026-12-06)", () => {
  it("emails the sign-up's contact, once per sign-up", () => {
    expect(pickParentAddressNudges([reg(), reg()])).toEqual([{ to: "student@example.com", payToken: "t1", hasAccount: false }]);
  });

  it("skips unpaid sign-ups, adults, and members whose parent has an address, answered or signed by LINE", () => {
    expect(
      pickParentAddressNudges([
        reg({ status: "pending" }),
        reg({ pay_token: "a", members: [member({ age: 20 })] }),
        reg({ pay_token: "b", members: [member({ parent_email: "p@example.com" })] }),
        reg({ pay_token: "c", members: [member({ parent_consented_at: "2026-12-05T00:00:00Z" })] }),
        reg({ pay_token: "d", members: [member({ parent_offline_consent_at: "2026-12-05T00:00:00Z" })] }),
        reg({ pay_token: "e", contact_email: null }),
      ]),
    ).toEqual([]);
  });

  it("emails a group sign-up when any member's parent address is missing", () => {
    const pick = pickParentAddressNudges([reg({ members: [member({ parent_email: "p@example.com" }), member()], user_id: "u1" })]);
    expect(pick).toEqual([{ to: "student@example.com", payToken: "t1", hasAccount: true }]);
  });
});

describe("parentAddressNudgeContent", () => {
  it("links the seat page and quotes the real parent-step button", () => {
    const email = parentAddressNudgeContent({ payToken: "abc", base: "https://passionseed.org", hasAccount: false });
    expect(email.html).toContain("https://passionseed.org/hackathon/join/abc");
    expect(email.text).toContain(SEND_PARENT_BUTTON_TH);
    const form = readFileSync(path.join(process.cwd(), "components/hackathon/elemental/research/ParentEmailForm.tsx"), "utf8");
    expect(form).toContain(SEND_PARENT_BUTTON_TH);
  });

  it("tells students with an account how to sign in with the email code", () => {
    const withAccount = parentAddressNudgeContent({ payToken: "abc", base: "https://passionseed.org", hasAccount: true });
    expect(withAccount.text).toContain("รหัส 6 หลัก");
    expect(withAccount.text).not.toContain("—");
  });
});
