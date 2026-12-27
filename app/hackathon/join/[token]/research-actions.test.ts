/** @jest-environment node */

import { HAND_IN_DEADLINE, HAND_IN_NOT_YET_TH, KICKOFF_AT, RESEARCH_VOICE_TH } from "@/lib/hackathon/elemental/research";

import { getParentShareLink, handInUploadUrl, sendParentLink, setStudentResearchChoice, submitHandIn, submitQuestionnaire } from "./research-actions";

jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

let mockUser: { id: string; email?: string; identities?: unknown[] } | null = { id: "user-1" };
// The session's verified JWT claims: amr says how it signed in.
let mockClaims: { sub: string; amr: unknown } | null = null;
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: mockUser } }),
      getClaims: async () => ({ data: mockClaims ? { claims: mockClaims } : null, error: null }),
    },
  }),
}));

const STUDENT_DISCORD = "100000000000000001";
const discordIdentity = (id: string) => ({ provider: "discord", id, identity_data: {} });
/** The student, signed in with the sign-up's Discord (added to the sign-up's own account). */
function studentDiscordSession() {
  mockReg = { ...mockReg!, discordUserId: STUDENT_DISCORD };
  mockUser = { id: "user-1", identities: [{ provider: "email", id: "user-1" }, discordIdentity(STUDENT_DISCORD)] };
  mockClaims = { sub: "user-1", amr: [{ method: "oauth", timestamp: 1 }] };
}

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
let mockExistingHandIn: { submittedAt: string } | null = null;
const mockSaveResponse = jest.fn(async () => undefined);
const mockSetStudentResearchOptIn = jest.fn(async () => undefined);
const mockOpenShared = jest.fn(async () => ({ token: "b".repeat(43), expiresAt: "2026-12-15T10:00:00.000Z" }));
const mockSetParentLink = jest.fn(async () => ({ token: "a".repeat(43), expiresAt: "2026-12-15T10:00:00.000Z" }));
jest.mock("@/lib/supabase/hackathon-research", () => ({
  getRegistrationForResearch: async () => mockReg,
  teamReadiness: async () => mockTeam,
  getHandIn: async () => mockExistingHandIn,
  saveHandIn: (...a: unknown[]) => mockSaveHandIn(...(a as [])),
  saveResponse: (...a: unknown[]) => mockSaveResponse(...(a as [])),
  setParentLink: (...a: unknown[]) => mockSetParentLink(...(a as [])),
  openSharedParentLink: (...a: unknown[]) => mockOpenShared(...(a as [])),
  setStudentResearchOptIn: (...a: unknown[]) => mockSetStudentResearchOptIn(...(a as [])),
  markParentEmailSent: async () => undefined,
  parentEmailsSentToday: async () => 0,
  parentEmailCapReached: (n: number) => n >= 3,
}));

// Files the team "uploaded": every key under its own prefix is there and small.
let mockHead: { size: number } | null = { size: 1000 };
jest.mock("@/lib/backblaze", () => ({
  b2: {
    headObject: async () => mockHead,
    publicUrl: (k: string) => `https://bucket.s3.backblazeb2.com/${k}`,
    getPresignedPutUrl: async (k: string) => `https://signed.example/${k}`,
  },
}));
let mockTeamElement: string | null = "earth";
let mockChangeResult: { state: string } = { state: "set" };
const mockChangeTeamElement = jest.fn(async (_input: unknown) => mockChangeResult);
jest.mock("@/lib/supabase/elemental-team-element", () => ({
  loadTeamElement: async () => mockTeamElement,
  changeTeamElement: (input: unknown) => mockChangeTeamElement(input),
}));

const TOKEN = "0123456789abcdef0123456789abcdef";
const PREFIX = "hackathon/elemental/handins/elemental-2026/t1/";
const handIn = {
  token: TOKEN,
  projectName: "ดินดี",
  element: "fire",
  problemTh: "ชุมชนไม่รู้ว่าน้ำบ่อมีสารหนู",
  description: "เครื่องวัดสารหนูราคาถูกสำหรับชุมชน",
  video: `${PREFIX}video-0123456789ab.mp4`,
  cover: `${PREFIX}cover-0123456789ab.jpg`,
  screenshots: [`${PREFIX}screenshot-0123456789ab.png`],
};

beforeEach(() => {
  mockUser = { id: "user-1" };
  mockClaims = { sub: "user-1", amr: [{ method: "magiclink", timestamp: 1 }] };
  mockReg = {
    id: "r1",
    eventSlug: "elemental-2026",
    status: "paid",
    teamId: "t1",
    userId: "user-1",
    discordUserId: null,
    memberCount: 1,
    contactEmail: "contact@example.com",
    members: [member],
  };
  mockTeam = [{ name: "มิว", ready: true, parent: "agreed", answered: true }];
  mockHead = { size: 1000 };
  mockTeamElement = "earth";
  mockChangeResult = { state: "set" };
  mockChangeTeamElement.mockClear();
  mockSaveHandIn.mockClear();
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
    expect(mockSaveHandIn).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "t1",
        userId: "user-1",
        projectName: "ดินดี",
        videoUrl: `https://bucket.s3.backblazeb2.com/${PREFIX}video-0123456789ab.mp4`,
        videoKey: `${PREFIX}video-0123456789ab.mp4`,
        coverImageUrl: `https://bucket.s3.backblazeb2.com/${PREFIX}cover-0123456789ab.jpg`,
        screenshotUrls: [`https://bucket.s3.backblazeb2.com/${PREFIX}screenshot-0123456789ab.png`],
      }),
    );
  });
  it("lets the team change its element here, and moves the team so judges follow (Angpao, 2026-12-10)", async () => {
    expect(await submitHandIn(handIn)).toEqual({ ok: true });
    expect(mockChangeTeamElement).toHaveBeenCalledWith({ registrationId: "r1", teamId: "t1", element: "fire" });
    expect(mockSaveHandIn).toHaveBeenCalledWith(expect.objectContaining({ element: "fire" }));
  });
  it("leaves the team alone when the element is the same", async () => {
    expect(await submitHandIn({ ...handIn, element: "earth" })).toEqual({ ok: true });
    expect(mockChangeTeamElement).not.toHaveBeenCalled();
  });
  it("refuses an element change once the team handed in on Discord", async () => {
    mockChangeResult = { state: "handed_in" };
    expect(await submitHandIn(handIn)).toMatchObject({ ok: false, error: expect.stringContaining("Discord") });
    expect(mockSaveHandIn).not.toHaveBeenCalled();
  });
  it("takes a hand-in without a cover", async () => {
    expect(await submitHandIn({ ...handIn, cover: "" })).toEqual({ ok: true });
    expect(mockSaveHandIn).toHaveBeenCalledWith(expect.objectContaining({ coverImageUrl: null }));
  });
  it("refuses a file outside the team's own folder, or one that never finished uploading", async () => {
    const other = "hackathon/elemental/handins/elemental-2026/t2/cover-0123456789ab.jpg";
    expect(await submitHandIn({ ...handIn, cover: other })).toMatchObject({ ok: false });
    expect(await submitHandIn({ ...handIn, cover: "https://evil.example/x.jpg" })).toMatchObject({ ok: false });
    mockHead = null;
    expect(await submitHandIn(handIn)).toMatchObject({ ok: false, error: expect.stringContaining("อัปโหลด") });
    expect(mockSaveHandIn).not.toHaveBeenCalled();
  });
  it("refuses a video over 500 MB even when the browser sent it anyway", async () => {
    mockHead = { size: 501 * 1024 * 1024 };
    expect(await submitHandIn(handIn)).toMatchObject({ ok: false, error: expect.stringContaining("ใหญ่เกินไป") });
  });
  it("needs a video", async () => {
    expect(await submitHandIn({ ...handIn, video: "" })).toMatchObject({ ok: false, error: expect.stringContaining("คลิป") });
  });
  it("closes after the deadline for a team that handed in on time", async () => {
    jest.setSystemTime(new Date(HAND_IN_DEADLINE.getTime() + 60_000));
    mockExistingHandIn = { submittedAt: new Date(HAND_IN_DEADLINE.getTime() - 60_000).toISOString() };
    try {
      expect(await submitHandIn(handIn)).toEqual({ ok: false, error: "ปิดรับผลงานแล้ว" });
      expect(mockSaveHandIn).not.toHaveBeenCalled();
    } finally {
      mockExistingHandIn = null;
    }
  });
  it("after the deadline, still takes a team with no hand-in, and lets it edit its late one (Angpao, 2026-12-13)", async () => {
    jest.setSystemTime(new Date(HAND_IN_DEADLINE.getTime() + 3 * 24 * 60 * 60_000));
    expect(await submitHandIn(handIn)).toEqual({ ok: true });
    mockExistingHandIn = { submittedAt: new Date(HAND_IN_DEADLINE.getTime() + 2 * 24 * 60 * 60_000).toISOString() };
    try {
      expect(await submitHandIn(handIn)).toEqual({ ok: true });
    } finally {
      mockExistingHandIn = null;
    }
  });
  it("doesn't open before kickoff, and says when it does (Big, 2026-12-01)", async () => {
    jest.setSystemTime(new Date(KICKOFF_AT.getTime() - 60_000));
    expect(await submitHandIn(handIn)).toEqual({ ok: false, error: HAND_IN_NOT_YET_TH });
    expect(HAND_IN_NOT_YET_TH).toBe("เริ่มส่งผลงานได้ตั้งแต่เปิดงาน ศ. 4 ธ.ค. 19:00 น.");
    expect(mockSaveHandIn).not.toHaveBeenCalled();
    jest.setSystemTime(KICKOFF_AT);
    expect(await submitHandIn(handIn)).toEqual({ ok: true });
  });
});

describe("submitQuestionnaire", () => {
  const answers = { hackathons: "1", shipped: "one", aiBuild: "often", pastProject: "แอปจองคิวโรงอาหาร", pastCustomer: "เพื่อนในโรงเรียน" };
  it("needs the research yes or no at the start, from the student's Discord session", async () => {
    studentDiscordSession();
    const result = await submitQuestionnaire({ token: TOKEN, memberId: "m1", phase: "start", answers });
    expect(result).toMatchObject({ ok: false });
    expect(mockSaveResponse).not.toHaveBeenCalled();
  });
  it("saves the answers and the student's research choice", async () => {
    studentDiscordSession();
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

const withdrawnMember = {
  ...member,
  parent_email: "parent@example.com",
  parent_consented_at: "2026-12-02T00:00:00Z",
  parent_withdrawn_at: "2026-12-03T00:00:00Z",
};

describe("sendParentLink", () => {
  it("emails the parent of a student under 20", async () => {
    expect(await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "Parent@Example.com" })).toEqual({ ok: true });
    expect(mockSetParentLink).toHaveBeenCalledWith("m1", "parent@example.com");
    expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ to: "parent@example.com" }));
  });
  it("after a withdrawal, resends to the saved address with nothing typed (Big, 2026-12-05)", async () => {
    mockReg = { ...mockReg!, members: [withdrawnMember] };
    expect(await sendParentLink({ token: TOKEN, memberId: "m1" })).toEqual({ ok: true });
    expect(mockSetParentLink).toHaveBeenCalledWith("m1", "parent@example.com");
    expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ to: "parent@example.com" }));
  });
  it("after a withdrawal, never sends to another address: it would overrule the parent's no", async () => {
    mockReg = { ...mockReg!, members: [withdrawnMember] };
    expect(await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "someone-else@example.com" })).toMatchObject({ ok: false });
    expect(mockSetParentLink).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });
  it("still refuses while the parent's yes stands", async () => {
    mockReg = { ...mockReg!, members: [{ ...member, parent_email: "parent@example.com", parent_consented_at: "2026-12-02T00:00:00Z" }] };
    expect(await sendParentLink({ token: TOKEN, memberId: "m1" })).toMatchObject({ ok: false });
    expect(mockSend).not.toHaveBeenCalled();
  });
  it("isn't needed at 20 or older", async () => {
    mockReg = { ...mockReg!, members: [{ ...member, age: 20 }] };
    expect(await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "p@example.com" })).toMatchObject({ ok: false });
    expect(mockSend).not.toHaveBeenCalled();
  });
});

describe("a group sign-up (security review of #451)", () => {
  const answers = { hackathons: "1", shipped: "one", aiBuild: "often", pastProject: "แอปจองคิวโรงอาหาร", pastCustomer: "เพื่อนในโรงเรียน" };
  const teammate = { ...member, id: "m2", position: 2, nickname: "ต้น", start_answered_at: "2026-12-01T00:00:00Z" };

  beforeEach(() => {
    mockReg = { ...mockReg!, memberCount: 2, members: [{ ...member, start_answered_at: "2026-12-01T00:00:00Z" }, teammate] };
  });

  it("can't answer the questionnaire for anyone, the lead included", async () => {
    for (const memberId of ["m1", "m2"]) {
      const result = await submitQuestionnaire({ token: TOKEN, memberId, phase: "start", answers, researchOptIn: true });
      expect(result).toMatchObject({ ok: false });
    }
    expect(mockSaveResponse).not.toHaveBeenCalled();
  });

  it("can't opt anyone into research", async () => {
    for (const memberId of ["m1", "m2"]) {
      expect(await setStudentResearchChoice({ token: TOKEN, memberId, researchOptIn: true })).toMatchObject({ ok: false });
    }
    expect(mockSetStudentResearchOptIn).not.toHaveBeenCalled();
  });

  it("still sends a teammate's parent the sign-off link", async () => {
    expect(await sendParentLink({ token: TOKEN, memberId: "m2", parentEmail: "parent@example.com" })).toEqual({ ok: true });
  });

  it("refuses the group's contact email as a teammate's parent: it belongs to whoever signed the group up", async () => {
    expect(await sendParentLink({ token: TOKEN, memberId: "m2", parentEmail: "Contact@Example.com" })).toMatchObject({ ok: false });
    expect(mockSend).not.toHaveBeenCalled();
  });
});

describe("a one-person sign-up answers for themselves", () => {
  it("may change their own research choice from their Discord session", async () => {
    mockReg = { ...mockReg!, members: [{ ...member, start_answered_at: "2026-12-01T00:00:00Z" }] };
    studentDiscordSession();
    expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn: true })).toEqual({ ok: true });
    expect(mockSetStudentResearchOptIn).toHaveBeenCalledWith("m1", true);
  });
});

describe("the research choice comes from the student's own Discord session (security review of #451)", () => {
  const answers = { hackathons: "1", shipped: "one", aiBuild: "often", pastProject: "แอปจองคิวโรงอาหาร", pastCustomer: "เพื่อนในโรงเรียน" };
  const answered = () => {
    mockReg = { ...mockReg!, members: [{ ...member, start_answered_at: "2026-12-01T00:00:00Z" }] };
  };

  it("a parent signed in with the contact email's code can't opt the student in, even on the account the student's Discord was added to", async () => {
    answered();
    studentDiscordSession();
    mockClaims = { sub: "user-1", amr: [{ method: "magiclink", timestamp: 2 }] }; // the email code, same account
    for (const researchOptIn of [true, false]) {
      expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn })).toEqual({
        ok: false,
        error: RESEARCH_VOICE_TH.other_session,
      });
    }
    expect(mockSetStudentResearchOptIn).not.toHaveBeenCalled();
  });

  it("the account still answers the questionnaire, and research is left alone", async () => {
    mockReg = { ...mockReg!, discordUserId: STUDENT_DISCORD };
    mockUser = { id: "user-1", identities: [discordIdentity(STUDENT_DISCORD)] };
    const result = await submitQuestionnaire({ token: TOKEN, memberId: "m1", phase: "start", answers, researchOptIn: true });
    expect(result).toEqual({ ok: true });
    expect(mockSaveResponse).toHaveBeenCalledWith(expect.objectContaining({ memberId: "m1", studentResearchOptIn: undefined }));
  });

  it("with no Discord linked yet, the choice waits and stays no", async () => {
    answered();
    mockClaims = { sub: "user-1", amr: [{ method: "oauth", timestamp: 1 }] };
    expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn: true })).toEqual({
      ok: false,
      error: RESEARCH_VOICE_TH.no_discord,
    });
    expect(RESEARCH_VOICE_TH.no_discord).toBe("เชื่อม Discord ก่อน แล้วเลือกได้");
    mockReg = { ...mockReg!, members: [member] };
    expect(await submitQuestionnaire({ token: TOKEN, memberId: "m1", phase: "start", answers, researchOptIn: true })).toEqual({ ok: true });
    expect(mockSaveResponse).toHaveBeenCalledWith(expect.objectContaining({ studentResearchOptIn: undefined }));
    expect(mockSetStudentResearchOptIn).not.toHaveBeenCalled();
  });

  it("the student's Discord session chooses, yes or no, on one account or on Discord's second account (#455)", async () => {
    answered();
    studentDiscordSession();
    expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn: true })).toEqual({ ok: true });
    expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn: false })).toEqual({ ok: true });
    mockUser = { id: "discord-account", identities: [discordIdentity(STUDENT_DISCORD)] };
    mockClaims = { sub: "discord-account", amr: ["oauth"] };
    expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn: true })).toEqual({ ok: true });
    expect(mockSetStudentResearchOptIn).toHaveBeenCalledTimes(3);
  });

  it("refuses another Discord, an account with another OAuth sign-in, and a session that isn't this user's", async () => {
    answered();
    studentDiscordSession();
    mockUser = { id: "user-1", identities: [discordIdentity("100000000000000009")] };
    expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn: true })).toMatchObject({ ok: false });

    studentDiscordSession();
    // "oauth" could mean Google here, so it doesn't prove Discord.
    mockUser = { ...mockUser!, identities: [...mockUser!.identities!, { provider: "google", id: "g-1", identity_data: {} }] };
    expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn: true })).toMatchObject({ ok: false });

    studentDiscordSession();
    mockClaims = { sub: "someone-else", amr: [{ method: "oauth", timestamp: 1 }] };
    expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn: true })).toMatchObject({ ok: false });

    studentDiscordSession();
    mockClaims = null;
    expect(await setStudentResearchChoice({ token: TOKEN, memberId: "m1", researchOptIn: true })).toMatchObject({ ok: false });
    expect(mockSetStudentResearchOptIn).not.toHaveBeenCalled();
  });
});

describe("sendParentLink refuses the student's own address (security review of #451)", () => {
  const refused = expect.objectContaining({ ok: false, error: expect.stringContaining("ใช้อีเมลนี้เป็นอีเมลผู้ปกครองไม่ได้") });

  it("the email they signed in with", async () => {
    mockUser = { id: "user-1", email: "Mew@Example.com" };
    expect(await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "mew@example.com" })).toEqual(refused);
    expect(mockSetParentLink).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("their Discord's email", async () => {
    mockUser = { id: "user-1", email: "mew@example.com", identities: [{ provider: "discord", identity_data: { email: "mew.discord@example.com" } }] };
    expect(await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "mew.discord@example.com" })).toEqual(refused);
  });

  it("the contact email, when they're on Discord's second account and the sign-up's account came from it", async () => {
    const discordAccount = { id: "discord-account", email: "d@example.com", identities: [{ provider: "discord", id: "100000000000000001", identity_data: {} }] };
    mockReg = { ...mockReg!, discordUserId: "100000000000000001" };
    mockUser = discordAccount;
    expect(await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "contact@example.com" })).toEqual(refused);
  });

  it("but takes a one-person sign-up's contact email when it isn't theirs (a parent filled in the form)", async () => {
    mockUser = { id: "user-1", email: "mew@example.com" };
    expect(await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "contact@example.com" })).toEqual({ ok: true });
  });

  it("logs only the parent address's domain", async () => {
    const info = jest.spyOn(console, "info").mockImplementation(() => {});
    await sendParentLink({ token: TOKEN, memberId: "m1", parentEmail: "parent@example.com" });
    const logged = info.mock.calls.flat().join(" ");
    expect(logged).toContain("example.com");
    expect(logged).not.toContain("parent@");
    info.mockRestore();
  });
});

describe("handInUploadUrl", () => {
  it("signs a key under the team's own folder", async () => {
    const r = await handInUploadUrl({ token: TOKEN, kind: "video", contentType: "video/mp4", size: 10_000_000 });
    expect(r).toMatchObject({ ok: true, ref: expect.stringMatching(/^hackathon\/elemental\/handins\/elemental-2026\/t1\/video-[0-9a-f-]+\.mp4$/) });
  });
  it("refuses a file that's too big or the wrong type before signing anything", async () => {
    expect(await handInUploadUrl({ token: TOKEN, kind: "video", contentType: "video/mp4", size: 600 * 1024 * 1024 })).toMatchObject({ ok: false });
    expect(await handInUploadUrl({ token: TOKEN, kind: "cover", contentType: "image/gif", size: 1000 })).toMatchObject({ ok: false });
  });
  it("needs the sign-up's own account", async () => {
    mockUser = { id: "someone-else" };
    expect(await handInUploadUrl({ token: TOKEN, kind: "cover", contentType: "image/png", size: 1000 })).toMatchObject({ ok: false });
  });
});

describe("getParentShareLink (Big, 2026-12-10: the student opens or shares the link, no email)", () => {
  it("returns the parent link and sends no email", async () => {
    const result = await getParentShareLink({ token: TOKEN, memberId: "m1" });
    expect(result).toEqual({ ok: true, url: expect.stringContaining(`/hackathon/elemental/parent/${"b".repeat(43)}`) });
    expect(mockOpenShared).toHaveBeenCalledWith("m1", null);
    expect(mockSend).not.toHaveBeenCalled();
  });
  it("keeps the emailed address's link when there is one", async () => {
    mockReg = { ...mockReg!, members: [{ ...member, parent_email: "p@example.com" }] };
    await getParentShareLink({ token: TOKEN, memberId: "m1" });
    expect(mockOpenShared).toHaveBeenCalledWith("m1", "p@example.com");
  });
  it("needs the sign-up's own account", async () => {
    mockUser = null;
    expect(await getParentShareLink({ token: TOKEN, memberId: "m1" })).toMatchObject({ ok: false });
    expect(mockOpenShared).not.toHaveBeenCalled();
  });
  it("won't reopen after the parent said no or withdrew: their answer stands", async () => {
    for (const patch of [{ parent_declined_at: "2026-12-02T00:00:00Z" }, { parent_withdrawn_at: "2026-12-02T00:00:00Z" }]) {
      mockReg = { ...mockReg!, members: [{ ...member, parent_email: "p@example.com", ...patch }] };
      expect(await getParentShareLink({ token: TOKEN, memberId: "m1" })).toMatchObject({ ok: false });
    }
    expect(mockOpenShared).not.toHaveBeenCalled();
  });
  it("is not needed at 20 and over", async () => {
    mockReg = { ...mockReg!, members: [{ ...member, age: 20 }] };
    expect(await getParentShareLink({ token: TOKEN, memberId: "m1" })).toMatchObject({ ok: false });
  });
});
