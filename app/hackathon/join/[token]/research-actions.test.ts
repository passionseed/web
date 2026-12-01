/** @jest-environment node */

import { HAND_IN_DEADLINE } from "@/lib/hackathon/elemental/research";

import { sendParentLink, submitHandIn, submitQuestionnaire } from "./research-actions";

jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

let mockUser: { id: string; identities?: unknown[] } | null = { id: "user-1" };
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mockUser } }) } }),
}));

const mockSend = jest.fn(async () => ({ ok: true }));
jest.mock("@/lib/trials/parent-email", () => ({
  configuredParentEmailTransport: () => ({ send: mockSend }),
  escapeHtml: (s: string) => s,
}));

const member = {
  id: "m1",
  position: 1,
  nickname: "มิว",
  full_name: "มิว ทดสอบ",
  age: 16,
  parent_email: null,
  parent_email_sent_at: null,
  parent_consented_at: null,
  parent_declined_at: null,
  parent_withdrawn_at: null,
  parent_research_opt_in: null,
  student_research_opt_in: null,
  start_answered_at: null,
  end_answered_at: null,
};
let mockReg: Record<string, unknown> | null;
let mockTeam: { name: string; ready: boolean; parent: string; answered: boolean }[];

const mockSaveHandIn = jest.fn(async () => undefined);
const mockSaveResponse = jest.fn(async () => undefined);
const mockSetParentLink = jest.fn(async () => ({ token: "a".repeat(43), expiresAt: "2026-12-15T10:00:00.000Z" }));
jest.mock("@/lib/supabase/hackathon-research", () => ({
  getRegistrationForResearch: async () => mockReg,
  teamReadiness: async () => mockTeam,
  getHandIn: async () => null,
  saveHandIn: (...a: unknown[]) => mockSaveHandIn(...(a as [])),
  saveResponse: (...a: unknown[]) => mockSaveResponse(...(a as [])),
  setParentLink: (...a: unknown[]) => mockSetParentLink(...(a as [])),
  setStudentResearchOptIn: async () => undefined,
  markParentEmailSent: async () => undefined,
  parentEmailsSentToday: async () => 0,
  parentEmailCapReached: (n: number) => n >= 3,
}));

const TOKEN = "0123456789abcdef0123456789abcdef";
const handIn = { token: TOKEN, projectName: "ดินดี", videoUrl: "https://youtu.be/x", description: "เครื่องวัดสารหนูราคาถูกสำหรับชุมชน" };

beforeEach(() => {
  mockUser = { id: "user-1" };
  mockReg = { id: "r1", eventSlug: "elemental-2026", status: "paid", teamId: "t1", userId: "user-1", discordUserId: null, members: [member] };
  mockTeam = [{ name: "มิว", ready: true, parent: "agreed", answered: true }];
  jest.useFakeTimers({ now: new Date("2026-12-08T12:00:00Z"), doNotFake: ["nextTick", "setImmediate"] });
});
afterEach(() => jest.useRealTimers());

describe("the signed-in account", () => {
  it("is required", async () => {
    mockUser = null;
    expect(await submitHandIn(handIn)).toMatchObject({ ok: false });
    expect(mockSaveHandIn).not.toHaveBeenCalled();
  });
  it("must be the one linked to the sign-up, not just anyone with the pay link", async () => {
    mockUser = { id: "someone-else" };
    expect(await submitHandIn(handIn)).toMatchObject({ ok: false, error: expect.stringContaining("บัญชีอื่น") });
    expect(mockSaveHandIn).not.toHaveBeenCalled();
  });
  it("may be the sign-up's Discord when it came in as a second account", async () => {
    const discordUser = (id: string) => ({ id: "discord-account", identities: [{ provider: "discord", id, identity_data: {} }] });
    mockReg = { ...mockReg!, discordUserId: "100000000000000001" };
    mockUser = discordUser("100000000000000002");
    expect(await submitHandIn(handIn)).toMatchObject({ ok: false, error: expect.stringContaining("บัญชีอื่น") });
    mockUser = discordUser("100000000000000001");
    expect(await submitHandIn(handIn)).toEqual({ ok: true });
  });
});

describe("submitHandIn", () => {
  it("is locked while a teammate isn't ready, and names them", async () => {
    mockTeam = [...mockTeam, { name: "ต้น", ready: false, parent: "waiting", answered: true }];
    const result = await submitHandIn(handIn);
    expect(result).toEqual({ ok: false, error: expect.stringContaining("ต้น") });
    expect(mockSaveHandIn).not.toHaveBeenCalled();
  });
  it("saves once the whole team is ready", async () => {
    expect(await submitHandIn(handIn)).toEqual({ ok: true });
    expect(mockSaveHandIn).toHaveBeenCalledWith(expect.objectContaining({ key: "t1", userId: "user-1", projectName: "ดินดี" }));
  });
  it("closes after the deadline", async () => {
    jest.setSystemTime(new Date(HAND_IN_DEADLINE.getTime() + 60_000));
    expect(await submitHandIn(handIn)).toEqual({ ok: false, error: "ปิดรับผลงานแล้ว" });
  });
});

describe("submitQuestionnaire", () => {
  const answers = { hackathons: "1", shipped: "one", aiBuild: "often", pastProject: "แอปจองคิวโรงอาหาร", pastCustomer: "เพื่อนในโรงเรียน" };
  it("needs the research yes or no at the start", async () => {
    const result = await submitQuestionnaire({ token: TOKEN, memberId: "m1", phase: "start", answers });
    expect(result).toMatchObject({ ok: false });
    expect(mockSaveResponse).not.toHaveBeenCalled();
  });
  it("saves the answers and the student's research choice", async () => {
    const result = await submitQuestionnaire({ token: TOKEN, memberId: "m1", phase: "start", answers, researchOptIn: false });
    expect(result).toEqual({ ok: true });
    expect(mockSaveResponse).toHaveBeenCalledWith(
      expect.objectContaining({ memberId: "m1", phase: "start", studentResearchOptIn: false, userId: "user-1" }),
    );
  });
  it("refuses a member of another sign-up", async () => {
    const result = await submitQuestionnaire({ token: TOKEN, memberId: "not-mine", phase: "start", answers, researchOptIn: true });
    expect(result).toMatchObject({ ok: false });
  });
});

describe("sendParentLink", () => {
  it("emails the parent of a student under 20", async () => {
    expect(await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "Parent@Example.com" })).toEqual({ ok: true });
    expect(mockSetParentLink).toHaveBeenCalledWith("m1", "parent@example.com");
    expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ to: "parent@example.com" }));
  });
  it("isn't needed at 20 or older", async () => {
    mockReg = { ...mockReg!, members: [{ ...member, age: 20 }] };
    expect(await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "p@example.com" })).toMatchObject({ ok: false });
    expect(mockSend).not.toHaveBeenCalled();
  });
});
