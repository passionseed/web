/** @jest-environment node */

import { submitElementalParentDecision } from "./actions";

jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "1.2.3.4", "user-agent": "jest" }),
}));

let mockTarget: Record<string, unknown> | null;
const mockRecord = jest.fn(async () => true);
jest.mock("@/lib/supabase/hackathon-research", () => ({
  findParentTarget: async () => mockTarget,
  recordParentDecision: (...a: unknown[]) => mockRecord(...(a as [])),
  setParentResearchChoice: async () => true,
  withdrawParentConsent: async () => true,
}));

const TOKEN = "a".repeat(43);
const answer = { token: TOKEN, agree: true, parentName: "ผู้ปกครอง ทดสอบ", relationship: "แม่", confirmed: true, researchOptIn: true };

beforeEach(() => {
  mockTarget = {
    age: 16,
    parent_email: "p@example.com",
    parent_consented_at: null,
    parent_declined_at: null,
    parent_withdrawn_at: null,
    parent_research_opt_in: null,
    student_research_opt_in: null,
    start_answered_at: null,
  };
});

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
