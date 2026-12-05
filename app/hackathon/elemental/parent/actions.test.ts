/** @jest-environment node */

import { NextRequest } from "next/server";

import { OTHER_LINK_OPENED, PARENT_COOKIE, parentFormId } from "@/lib/hackathon/elemental/parent-session";

import { GET as openEmailLink } from "./[token]/route";
import {
  changeElementalParentResearch,
  submitElementalParentDecision,
  withdrawElementalParentDecision,
} from "./actions";

jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const TOKEN = "a".repeat(43);
const FORM = parentFormId(TOKEN);
let mockCookies: { name: string; value: string }[] = [];
jest.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "1.2.3.4", "user-agent": "jest" }),
  cookies: async () => ({ getAll: () => mockCookies }),
}));

let mockTarget: Record<string, unknown> | null;
const mockRecord = jest.fn(async () => true);
const mockWithdraw = jest.fn(async () => true);
const mockResearch = jest.fn(async () => true);
jest.mock("@/lib/supabase/hackathon-research", () => ({
  findParentTarget: async () => mockTarget,
  recordParentDecision: (...a: unknown[]) => mockRecord(...(a as [])),
  setParentResearchChoice: (...a: unknown[]) => mockResearch(...(a as [])),
  withdrawParentConsent: (...a: unknown[]) => mockWithdraw(...(a as [])),
}));

// No real email: the transport is a mock.
const mockSend = jest.fn(async () => ({ ok: true }));
jest.mock("@/lib/trials/parent-email", () => ({
  configuredParentEmailTransport: () => ({ send: mockSend }),
  escapeHtml: (s: string) => String(s),
}));

const answer = {
  agree: true,
  parentName: "ผู้ปกครอง ทดสอบ",
  relationship: "แม่",
  researchOptIn: true,
  formId: FORM,
};

/** One tap on the page: nothing typed, nothing else picked. */
const oneTap = { agree: true, formId: FORM };

beforeEach(() => {
  mockCookies = [{ name: PARENT_COOKIE, value: TOKEN }];
  mockTarget = {
    id: "m1",
    nickname: "มิว",
    full_name: "มิว ทดสอบ",
    age: 16,
    parent_email: "p@example.com",
    parent_name: "แม่ของมิว จากใบสมัคร",
    parent_consented_at: null,
    parent_declined_at: null,
    parent_withdrawn_at: null,
    parent_research_opt_in: null,
    student_research_opt_in: null,
    start_answered_at: null,
    contactEmail: "contact@example.com",
  };
  jest.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("submitElementalParentDecision", () => {
  it("records the signature, where it came from, and the research choice", async () => {
    expect(await submitElementalParentDecision(answer)).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenCalledWith(
      TOKEN,
      { agree: true, researchOptIn: true },
      { parentName: "ผู้ปกครอง ทดสอบ", relationship: "แม่", ip: "1.2.3.4", userAgent: "jest" },
    );
  });
  it("agrees with one tap: signs with the parent's name from the sign-up, no relationship, research not answered", async () => {
    expect(await submitElementalParentDecision(oneTap)).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenCalledWith(
      TOKEN,
      { agree: true, researchOptIn: null },
      { parentName: "แม่ของมิว จากใบสมัคร", relationship: null, ip: "1.2.3.4", userAgent: "jest" },
    );
  });
  it("takes a research answer either way, and never makes one up", async () => {
    expect(await submitElementalParentDecision({ ...oneTap, researchOptIn: false })).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenLastCalledWith(TOKEN, { agree: true, researchOptIn: false }, expect.anything());
    expect(await submitElementalParentDecision({ ...oneTap, researchOptIn: "yes" as unknown as boolean })).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenLastCalledWith(TOKEN, { agree: true, researchOptIn: null }, expect.anything());
  });
  it("declines with one tap too, and a decline is never a research yes", async () => {
    expect(await submitElementalParentDecision({ ...oneTap, agree: false, researchOptIn: true })).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenLastCalledWith(TOKEN, { agree: false, researchOptIn: false }, expect.anything());
  });
  it("needs a name: the typed one, else the sign-up's", async () => {
    expect(await submitElementalParentDecision({ ...oneTap, parentName: "x" })).toMatchObject({ ok: false });
    mockTarget = { ...mockTarget!, parent_name: null };
    expect(await submitElementalParentDecision(oneTap)).toEqual({ ok: false, error: "พิมพ์ชื่อ-นามสกุลผู้ปกครองก่อนนะคะ" });
    expect(mockRecord).not.toHaveBeenCalled();
    expect(await submitElementalParentDecision({ ...oneTap, parentName: "  พิมพ์ เอง  " })).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenLastCalledWith(TOKEN, expect.anything(), expect.objectContaining({ parentName: "พิมพ์ เอง" }));
  });
  it("refuses a relationship that isn't on the list", async () => {
    expect(await submitElementalParentDecision({ ...oneTap, relationship: "เพื่อน" })).toMatchObject({ ok: false });
    expect(mockRecord).not.toHaveBeenCalled();
  });
  it("lets a parent who withdrew agree again (Big, 2026-12-05)", async () => {
    mockTarget = { ...mockTarget!, parent_consented_at: "2026-12-01T00:00:00Z", parent_withdrawn_at: "2026-12-02T00:00:00Z" };
    expect(await submitElementalParentDecision(oneTap)).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenCalledWith(TOKEN, { agree: true, researchOptIn: null }, expect.anything());
  });
  it("refuses a dead link or one already agreed", async () => {
    mockTarget = null;
    expect(await submitElementalParentDecision(answer)).toMatchObject({ ok: false });
    mockTarget = { age: 16, parent_consented_at: "2026-12-01T00:00:00Z" };
    expect(await submitElementalParentDecision(answer)).toEqual({ ok: false, error: "บันทึกความยินยอมไว้แล้วค่ะ" });
  });
});

describe("the parent's token comes from the httpOnly cookie, never the page (security review of #451)", () => {
  it("asks them to open the email link again when the cookie is gone, and records nothing", async () => {
    mockCookies = [];
    expect(await submitElementalParentDecision(answer)).toEqual({ ok: false, error: expect.stringContaining("เปิดลิงก์จากอีเมลอีกครั้ง") });
    expect(await changeElementalParentResearch(false, FORM)).toMatchObject({ ok: false });
    expect(await withdrawElementalParentDecision(FORM)).toMatchObject({ ok: false });
    expect(mockRecord).not.toHaveBeenCalled();
    expect(mockResearch).not.toHaveBeenCalled();
    expect(mockWithdraw).not.toHaveBeenCalled();
  });
  it("ignores a token the client sends", async () => {
    mockCookies = [];
    const sneaky = { ...answer, token: TOKEN } as unknown as typeof answer;
    expect(await submitElementalParentDecision(sneaky)).toMatchObject({ ok: false });
    expect(mockRecord).not.toHaveBeenCalled();
  });
  it("uses the cookie's token for the research choice and the withdrawal", async () => {
    expect(await changeElementalParentResearch(false, FORM)).toEqual({ ok: true });
    expect(mockResearch).toHaveBeenCalledWith(TOKEN, false);
    mockTarget = { ...mockTarget!, parent_consented_at: "2026-12-01T00:00:00Z" };
    expect(await withdrawElementalParentDecision(FORM)).toEqual({ ok: true });
    expect(mockWithdraw).toHaveBeenCalledWith(TOKEN);
  });
});

describe("the notice to the sign-up's contact email (security review of #451)", () => {
  it("goes out when a parent answers, saying only that they answered", async () => {
    await submitElementalParentDecision(answer);
    expect(mockSend).toHaveBeenCalledTimes(1);
    const sent = (mockSend.mock.calls[0] as unknown as [{ to: string; subject: string; html: string }])[0];
    expect(sent.to).toBe("contact@example.com");
    expect(sent.subject).toContain("มีการตอบแบบฟอร์มความยินยอมในนามผู้ปกครองของ มิว แล้ว");
    expect(sent.html).toContain("ถ้าผู้ปกครองของ มิว ไม่ได้เป็นคนตอบ");
    expect(sent.html).not.toMatch(/งานวิจัย|ไม่ยินยอม/);
  });
  it("goes out when a parent withdraws", async () => {
    mockTarget = { ...mockTarget!, parent_consented_at: "2026-12-01T00:00:00Z" };
    await withdrawElementalParentDecision(FORM);
    const sent = (mockSend.mock.calls[0] as unknown as [{ subject: string }])[0];
    expect(sent.subject).toContain("มีการถอนความยินยอมในนามผู้ปกครองของ");
  });
  it("isn't sent to the parent's own address", async () => {
    mockTarget = { ...mockTarget!, contactEmail: "p@example.com" };
    await submitElementalParentDecision(answer);
    expect(mockSend).not.toHaveBeenCalled();
  });
  it("never fails the parent's answer", async () => {
    mockSend.mockResolvedValueOnce({ ok: false, code: "provider_unavailable" } as never);
    jest.spyOn(console, "error").mockImplementation(() => {});
    expect(await submitElementalParentDecision(answer)).toEqual({ ok: true });
  });
  it("logs only the parent address's domain", async () => {
    const info = jest.spyOn(console, "info").mockImplementation(() => {});
    await submitElementalParentDecision(answer);
    const logged = info.mock.calls.flat().join(" ");
    expect(logged).toContain("example.com");
    expect(logged).not.toContain("p@example.com");
  });
});

/** The cookie a browser keeps after following the emailed link: the last one opened wins. */
async function followLink(token: string) {
  const res = await openEmailLink(new NextRequest(`https://passionseed.org/hackathon/elemental/parent/${token}`), {
    params: Promise.resolve({ token }),
  });
  const value = /el_parent=([^;]*)/.exec(res.headers.get("set-cookie") ?? "")?.[1] ?? "";
  mockCookies = [{ name: PARENT_COOKIE, value }];
}

describe("a parent with two children (security review of #451)", () => {
  const CHILD_A = "A".repeat(43);
  const CHILD_B = "B".repeat(43);

  it("refuses child A's page once child B's link replaced the cookie, and records nothing", async () => {
    await followLink(CHILD_A);
    const formA = parentFormId(CHILD_A); // what child A's page rendered
    await followLink(CHILD_B); // a second tab: the cookie now holds B's token
    expect(mockCookies[0].value).toBe(CHILD_B);

    expect(await submitElementalParentDecision({ ...answer, formId: formA })).toEqual({ ok: false, error: OTHER_LINK_OPENED });
    expect(await changeElementalParentResearch(true, formA)).toEqual({ ok: false, error: OTHER_LINK_OPENED });
    expect(await withdrawElementalParentDecision(formA)).toEqual({ ok: false, error: OTHER_LINK_OPENED });
    expect(mockRecord).not.toHaveBeenCalled();
    expect(mockResearch).not.toHaveBeenCalled();
    expect(mockWithdraw).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("answers for B from B's page, and for A again once A's link is reopened", async () => {
    await followLink(CHILD_A);
    await followLink(CHILD_B);
    expect(await submitElementalParentDecision({ ...answer, formId: parentFormId(CHILD_B) })).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenLastCalledWith(CHILD_B, expect.anything(), expect.anything());

    await followLink(CHILD_A);
    expect(await submitElementalParentDecision({ ...answer, formId: parentFormId(CHILD_A) })).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenLastCalledWith(CHILD_A, expect.anything(), expect.anything());
  });

  it("refuses a missing or made-up form id", async () => {
    for (const formId of [undefined, "", "x", TOKEN, parentFormId("C".repeat(43))]) {
      expect(await submitElementalParentDecision({ ...answer, formId: formId as string })).toEqual({
        ok: false,
        error: OTHER_LINK_OPENED,
      });
    }
    expect(mockRecord).not.toHaveBeenCalled();
  });

  it("the message names nobody and is written for a parent", () => {
    expect(OTHER_LINK_OPENED).not.toMatch(/—|น้อง/);
    expect(OTHER_LINK_OPENED).toMatch(/ค่ะ|คะ/);
  });
});
