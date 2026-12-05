import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import type { OwnerConfirmRecord } from "@/lib/hackathon/elemental/owner-confirm";
import type { OwnerPrefill } from "@/lib/hackathon/elemental/owner-prefill";

import { OwnerConfirm } from "../OwnerConfirm";
import { OwnerKit } from "../OwnerKit";

const HINT = "เรากรอกข้อมูลที่รู้ไว้ให้แล้ว แก้ได้ทุกช่อง";

const prefill: OwnerPrefill = {
  name: "ผู้ทดสอบ ระบบ",
  title: "ผู้อำนวยการ",
  credit: "องค์กรทดสอบ",
  roles: { clip: false, judge: true, demoDay: true, mentor: true },
  at: "2026-12-01T12:00:00.000Z",
};

const saved: OwnerConfirmRecord = {
  v: 1,
  org: "test-org",
  element: "water",
  name: "ชื่อที่เจ้าของพิมพ์เอง",
  title: "",
  credit: "เครดิตของเจ้าของ",
  email: "owner@example.org",
  roles: { clip: true, judge: false, demoDay: false, mentor: false },
  terms: [],
  savedAt: "2026-12-01T03:00:00.000Z",
};

const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
const box = (name: RegExp) => screen.getByRole("checkbox", { name }) as HTMLInputElement;

const form = (props: { saved?: OwnerConfirmRecord | null; prefill?: OwnerPrefill | null }) =>
  render(
    <OwnerConfirm org="test-org" element="water" signature="sig" due="2 ธ.ค." accent="#fff" saved={props.saved ?? null} prefill={props.prefill ?? null} />
  );

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
  // jsdom has no fetch. Mount-time loads (the Q&A picker) never answer; the save test sets its own.
  global.fetch = jest.fn(() => new Promise<Response>(() => {})) as typeof fetch;
});

describe("OwnerConfirm starts from staff's prefill", () => {
  it("nothing saved: the fields and roles start from the prefill, email empty, with the hint", () => {
    form({ prefill });
    expect(field(/^ชื่อ-นามสกุล/).value).toBe("ผู้ทดสอบ ระบบ");
    expect(field(/^ตำแหน่ง/).value).toBe("ผู้อำนวยการ");
    expect(field(/^ชื่อที่ให้แสดงเป็นเครดิต/).value).toBe("องค์กรทดสอบ");
    expect(field(/^อีเมล/).value).toBe("");
    expect(box(/^คลิปเล่าโจทย์/).checked).toBe(false);
    expect(box(/^ร่วมตัดสินโจทย์ของคุณ/).checked).toBe(true);
    expect(box(/^มาดูผลงานจริงที่ Demo Day/).checked).toBe(true);
    expect(screen.getByText(HINT)).toBeInTheDocument();
    // The terms tick still names who signs, from the prefilled credit; it starts unticked.
    expect(box(/^ฉันยืนยันตามนี้ ในนามของ องค์กรทดสอบ/).checked).toBe(false);
  });

  it("a saved confirmation wins over the prefill, and there's no hint", () => {
    form({ saved, prefill });
    expect(field(/^ชื่อ-นามสกุล/).value).toBe("ชื่อที่เจ้าของพิมพ์เอง");
    expect(field(/^ตำแหน่ง/).value).toBe("");
    expect(field(/^ชื่อที่ให้แสดงเป็นเครดิต/).value).toBe("เครดิตของเจ้าของ");
    expect(field(/^อีเมล/).value).toBe("owner@example.org");
    expect(box(/^คลิปเล่าโจทย์/).checked).toBe(true);
    expect(box(/^ร่วมตัดสินโจทย์ของคุณ/).checked).toBe(false);
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it("never fills the email, even if a record somehow carried one", () => {
    form({ prefill: { ...prefill, email: "staff@example.org" } as OwnerPrefill });
    expect(field(/^อีเมล/).value).toBe("");
  });

  it("a prefill without roles keeps the form's default: only the clip ticked", () => {
    form({ prefill: { name: "ผู้ทดสอบ", at: prefill.at } });
    expect(field(/^ชื่อ-นามสกุล/).value).toBe("ผู้ทดสอบ");
    expect(field(/^ตำแหน่ง/).value).toBe("");
    expect(box(/^คลิปเล่าโจทย์/).checked).toBe(true);
    expect(box(/^ร่วมตัดสินโจทย์ของคุณ/).checked).toBe(false);
  });

  it("no prefill and nothing saved: blank as before, no hint", () => {
    form({});
    expect(field(/^ชื่อ-นามสกุล/).value).toBe("");
    expect(box(/^คลิปเล่าโจทย์/).checked).toBe(true);
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it("the hint goes once the owner saves", async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: async () => ({ record: { ...saved, name: "ผู้ทดสอบ ระบบ" } }) });
    form({ prefill });
    fireEvent.click(box(/^ฉันยืนยันตามนี้/));
    fireEvent.click(screen.getByRole("button", { name: "ยืนยันและบันทึก" }));
    await waitFor(() => expect(screen.queryByText(HINT)).toBeNull());
    expect(screen.getByRole("status")).toHaveTextContent("ยืนยันแล้ว");
  });
});

describe("OwnerKit hands the prefill to the confirm form", () => {
  const progress = { clips: 0, uploadsOpen: true, mentor: { cells: [], waiting: 0, awaitingApproval: false } };

  it("signed link with a prefill: the confirm form starts filled", () => {
    render(<OwnerKit element="water" upload={{ org: "test-org", signature: "sig" }} confirmed={null} prefill={prefill} progress={progress} />);
    expect(field(/^ชื่อ-นามสกุล/).value).toBe("ผู้ทดสอบ ระบบ");
    expect(field(/^อีเมล/).value).toBe("");
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });
});
