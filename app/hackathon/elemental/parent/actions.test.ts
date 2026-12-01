/** @jest-environment node */

import { PARENT_COOKIE } from "@/lib/hackathon/elemental/parent-session";

import {
  changeElementalParentResearch,
  submitElementalParentDecision,
  withdrawElementalParentDecision,
} from "./actions";

jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const TOKEN = "a".repeat(43);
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

const answer = { agree: true, parentName: "ผู้ปกครอง ทดสอบ", relationship: "แม่", confirmed: true, researchOptIn: true };

beforeEach(() => {
  mockCookies = [{ name: PARENT_COOKIE, value: TOKEN }];
  mockTarget = {
    id: "m1",
    nickname: "มิว",
    full_name: "มิว ทดสอบ",
    age: 16,
    parent_email: "p@example.com",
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
  it("needs a research answer to agree, either way", async () => {
    expect(await submitElementalParentDecision({ ...answer, researchOptIn: null })).toMatchObject({ ok: false });
    expect(await submitElementalParentDecision({ ...answer, researchOptIn: false })).toEqual({ ok: true });
  });
  it("needs the tick to agree, but not to decline", async () => {
    expect(await submitElementalParentDecision({ ...answer, confirmed: false })).toMatchObject({ ok: false });
    expect(await submitElementalParentDecision({ ...answer, agree: false, confirmed: false, researchOptIn: null })).toEqual({ ok: true });
    expect(mockRecord).toHaveBeenLastCalledWith(TOKEN, { agree: false, researchOptIn: false }, expect.anything());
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
    expect(await changeElementalParentResearch(false)).toMatchObject({ ok: false });
    expect(await withdrawElementalParentDecision()).toMatchObject({ ok: false });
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
    expect(await changeElementalParentResearch(false)).toEqual({ ok: true });
    expect(mockResearch).toHaveBeenCalledWith(TOKEN, false);
    mockTarget = { ...mockTarget!, parent_consented_at: "2026-12-01T00:00:00Z" };
    expect(await withdrawElementalParentDecision()).toEqual({ ok: true });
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
    await withdrawElementalParentDecision();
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
