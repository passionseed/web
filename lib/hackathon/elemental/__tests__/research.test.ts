import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  HAND_IN_DEADLINE,
  HAND_IN_TH,
  handInOpen,
  handInSchema,
  maskEmail,
  memberReady,
  parentLinkExpiry,
  parentLinkLive,
  parentState,
  researchCounts,
  teamKey,
  type MemberResearchRow,
} from "@/lib/hackathon/elemental/research";
import { buildElementalParentEmail } from "@/lib/hackathon/elemental/research-email";
import { answersSchema, itemsFor } from "@/lib/hackathon/elemental/research-questionnaire";

const base: MemberResearchRow = {
  age: 16,
  parent_email: null,
  parent_consented_at: null,
  parent_declined_at: null,
  parent_withdrawn_at: null,
  parent_research_opt_in: null,
  student_research_opt_in: null,
  start_answered_at: null,
};
const at = "2026-12-01T10:00:00Z";

describe("parentState", () => {
  it("needs no parent at 20 or older", () => {
    expect(parentState({ ...base, age: 20 })).toBe("not_needed");
  });
  it("follows the parent's answer, withdrawal first", () => {
    expect(parentState(base)).toBe("not_sent");
    expect(parentState({ ...base, parent_email: "p@x.com" })).toBe("waiting");
    expect(parentState({ ...base, parent_email: "p@x.com", parent_declined_at: at })).toBe("declined");
    expect(parentState({ ...base, parent_consented_at: at })).toBe("agreed");
    expect(parentState({ ...base, parent_consented_at: at, parent_withdrawn_at: at })).toBe("withdrawn");
  });
});

describe("memberReady", () => {
  it("needs both the questionnaire and, under 20, the parent's yes", () => {
    expect(memberReady({ ...base, start_answered_at: at })).toBe(false);
    expect(memberReady({ ...base, parent_consented_at: at })).toBe(false);
    expect(memberReady({ ...base, parent_consented_at: at, start_answered_at: at })).toBe(true);
    expect(memberReady({ ...base, age: 21, start_answered_at: at })).toBe(true);
  });
  it("is not ready once the parent withdraws", () => {
    expect(memberReady({ ...base, parent_consented_at: at, parent_withdrawn_at: at, start_answered_at: at })).toBe(false);
  });
});

describe("researchCounts", () => {
  const agreed = { ...base, parent_consented_at: at, start_answered_at: at };
  it("needs the student's yes and, under 20, the parent's yes", () => {
    expect(researchCounts({ ...agreed, student_research_opt_in: true, parent_research_opt_in: true })).toBe(true);
    expect(researchCounts({ ...agreed, student_research_opt_in: true, parent_research_opt_in: false })).toBe(false);
    expect(researchCounts({ ...agreed, student_research_opt_in: false, parent_research_opt_in: true })).toBe(false);
    expect(researchCounts({ ...base, student_research_opt_in: true, parent_research_opt_in: true })).toBe(false);
  });
  it("needs only the student at 20 or older", () => {
    expect(researchCounts({ ...base, age: 22, student_research_opt_in: true })).toBe(true);
  });
  it("stops counting when the parent withdraws", () => {
    expect(
      researchCounts({ ...agreed, parent_withdrawn_at: at, student_research_opt_in: true, parent_research_opt_in: true }),
    ).toBe(false);
  });
});

describe("hand-in", () => {
  it("closes at the hand-in time in facts.ts", () => {
    const due = ELEMENTAL.schedule.filter((s) => s.kind === "due").at(-1)!;
    expect(due.th).toBe("ส่งผลงาน");
    expect(HAND_IN_DEADLINE).toEqual(new Date(`${due.date}T${due.time}:00+07:00`));
    expect(HAND_IN_TH).toBe(`พฤ. 10 ธ.ค. ${due.time} น.`);
    expect(handInOpen(new Date(HAND_IN_DEADLINE.getTime() - 1000))).toBe(true);
    expect(handInOpen(new Date(HAND_IN_DEADLINE.getTime() + 1000))).toBe(false);
  });
  it("needs a name, an http(s) video link and a description", () => {
    const ok = { projectName: "ดินดี", videoUrl: "https://youtu.be/x", description: "เครื่องวัดสารหนูราคาถูกสำหรับชุมชน", prototypeUrl: "" };
    expect(handInSchema.safeParse(ok).success).toBe(true);
    expect(handInSchema.safeParse({ ...ok, videoUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(handInSchema.safeParse({ ...ok, description: "สั้น" }).success).toBe(false);
  });
  it("keys a team by its id, a lone sign-up by itself", () => {
    expect(teamKey("t1", "r1")).toBe("t1");
    expect(teamKey(null, "r1")).toBe("reg:r1");
  });
});

describe("start questionnaire", () => {
  const full = {
    hackathons: "0",
    shipped: "none",
    aiBuild: "tried",
    pastProject: "ยังไม่เคย",
    pastCustomer: "ยังไม่เคย",
  };
  it("accepts every item answered", () => {
    expect(itemsFor("start").length).toBeGreaterThanOrEqual(5);
    expect(answersSchema("start").safeParse(full).success).toBe(true);
  });
  it("refuses a missing item, an unknown option or an extra key", () => {
    const { pastCustomer: _omit, ...missing } = full;
    expect(answersSchema("start").safeParse(missing).success).toBe(false);
    expect(answersSchema("start").safeParse({ ...full, hackathons: "99" }).success).toBe(false);
    expect(answersSchema("start").safeParse({ ...full, extra: "x" }).success).toBe(false);
  });
});

describe("maskEmail", () => {
  it("keeps the first letter and the domain", () => {
    expect(maskEmail("parent@gmail.com")).toBe("p•••@gmail.com");
    expect(maskEmail(null)).toBeNull();
  });
});

describe("parent link", () => {
  const now = new Date("2026-12-02T03:00:00Z");
  it("works for 14 days from when it is sent", () => {
    const expires = parentLinkExpiry(now).toISOString();
    expect(expires).toBe("2026-12-16T03:00:00.000Z");
    expect(parentLinkLive(expires, new Date("2026-12-16T02:59:59Z"))).toBe(true);
    expect(parentLinkLive(expires, new Date("2026-12-16T03:00:00Z"))).toBe(false);
  });
  it("is dead with no expiry or a bad one", () => {
    expect(parentLinkLive(null, now)).toBe(false);
    expect(parentLinkLive("not a date", now)).toBe(false);
  });
  it("tells the parent until when the link works, and escapes the name", () => {
    const email = buildElementalParentEmail({ nickname: "<b>มิว</b>", url: "https://example.com/x", until: "16 ธ.ค." });
    expect(email.html).toContain("16 ธ.ค.");
    expect(email.html).not.toContain("<b>มิว</b>");
  });
});
