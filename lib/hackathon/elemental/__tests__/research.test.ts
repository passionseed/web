import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  actsAsSelf,
  beforeStartMemberDone,
  HAND_IN_DEADLINE,
  HAND_IN_TH,
  handInOpen,
  handInSchema,
  maskEmail,
  certificateAllowed,
  memberReady,
  parentBlocksHandIn,
  offlineConsentAllowed,
  offlineConsentSchema,
  parentDone,
  parentLinkExpiry,
  parentLinkLive,
  parentState,
  researchCounts,
  researchVoice,
  RESEARCH_VOICE_LATER_TH,
  RESEARCH_VOICE_TH,
  soloSignUp,
  teamKey,
  type MemberResearchRow,
} from "@/lib/hackathon/elemental/research";
import { handInTh, openingTh } from "@/components/hackathon/elemental/elemental-faq";
import { PARENT_AGREE_LABEL, parentSummaryRows } from "@/lib/hackathon/elemental/parent-summary";
import { PARENT_EMAIL_BUTTON, buildElementalParentEmail } from "@/lib/hackathon/elemental/research-email";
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
  parent_offline_consent_at: null,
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

describe("parent sign-off staff recorded from LINE or paper", () => {
  const offline = { ...base, parent_email: "p@x.com", parent_offline_consent_at: at, start_answered_at: at };

  it("unlocks the hand-in like the parent's own yes", () => {
    expect(parentState(offline)).toBe("agreed_offline");
    expect(parentDone(offline)).toBe(true);
    expect(memberReady(offline, true)).toBe(true);
    // The questionnaire no longer holds up the hand-in (Angpao, 2026-12-10).
    expect(memberReady({ ...offline, start_answered_at: null }, true)).toBe(true);
  });

  it("is never a research yes, whatever the opt-in columns say", () => {
    expect(researchCounts({ ...offline, student_research_opt_in: true, parent_research_opt_in: true }, true)).toBe(false);
  });

  it("gives way to the parent's own answer on the link", () => {
    expect(parentState({ ...offline, parent_declined_at: at })).toBe("declined");
    expect(memberReady({ ...offline, parent_declined_at: at }, true)).toBe(false);
    expect(parentState({ ...offline, parent_consented_at: at, parent_withdrawn_at: at })).toBe("withdrawn");
    // The parent signed online after all: now their research choice counts.
    const signed = { ...offline, parent_consented_at: at, student_research_opt_in: true, parent_research_opt_in: true };
    expect(parentState(signed)).toBe("agreed");
    expect(researchCounts(signed, true)).toBe(true);
  });

  it("means nothing at 20 or older", () => {
    expect(parentState({ ...offline, age: 20 })).toBe("not_needed");
  });

  it("may be recorded only while the parent hasn't answered on the link", () => {
    expect(offlineConsentAllowed("not_sent")).toBe(true);
    expect(offlineConsentAllowed("waiting")).toBe(true);
    for (const s of ["not_needed", "agreed", "agreed_offline", "declined", "withdrawn"] as const) {
      expect(offlineConsentAllowed(s)).toBe(false);
    }
  });

  it("needs LINE or paper and a short note", () => {
    const ok = { memberId: "00000000-0000-4000-8000-000000000001", via: "line", note: "แม่ยืนยันในไลน์ 2 ธ.ค." };
    expect(offlineConsentSchema.safeParse(ok).success).toBe(true);
    expect(offlineConsentSchema.safeParse({ ...ok, via: "paper" }).success).toBe(true);
    expect(offlineConsentSchema.safeParse({ ...ok, via: "email" }).success).toBe(false);
    expect(offlineConsentSchema.safeParse({ ...ok, note: "  ok " }).success).toBe(false);
    expect(offlineConsentSchema.safeParse({ ...ok, note: "x".repeat(301) }).success).toBe(false);
    expect(offlineConsentSchema.safeParse({ ...ok, memberId: "m1" }).success).toBe(false);
  });
});

describe("memberReady", () => {
  it("is held up only by a parent's no: not by the questionnaire or a parent who hasn't answered (Angpao, 2026-12-10)", () => {
    expect(memberReady({ ...base, start_answered_at: at }, true)).toBe(true);
    expect(memberReady({ ...base, parent_email: "p@x.com", start_answered_at: at }, true)).toBe(true);
    expect(memberReady({ ...base, parent_declined_at: at, start_answered_at: at }, true)).toBe(false);
    expect(memberReady({ ...base, parent_consented_at: at }, true)).toBe(true);
    expect(memberReady(base, true)).toBe(true);
    expect(memberReady({ ...base, parent_consented_at: at, start_answered_at: at }, true)).toBe(true);
    expect(memberReady({ ...base, age: 21, start_answered_at: at }, true)).toBe(true);
  });
  it("is not ready once the parent withdraws", () => {
    expect(memberReady({ ...base, parent_consented_at: at, parent_withdrawn_at: at, start_answered_at: at }, true)).toBe(false);
  });
});

describe("a group sign-up (security review of #451)", () => {
  const solo = { memberCount: 1, members: [{ id: "m1" }] };
  const group = { memberCount: 3, members: [{ id: "m1" }, { id: "m2" }, { id: "m3" }] };

  it("only a one-person sign-up's account answers, and only for that person", () => {
    expect(soloSignUp(solo)).toBe(true);
    expect(soloSignUp(group)).toBe(false);
    // member_count and the rows must agree: a short read is not one person.
    expect(soloSignUp({ memberCount: 2, members: [{ id: "m1" }] })).toBe(false);
    expect(actsAsSelf(solo, "m1")).toBe(true);
    expect(actsAsSelf(solo, "m2")).toBe(false);
    for (const id of ["m1", "m2", "m3"]) expect(actsAsSelf(group, id)).toBe(false);
  });

  it("never counts for research, whatever the columns say", () => {
    const yes = { ...base, parent_consented_at: at, student_research_opt_in: true, parent_research_opt_in: true };
    expect(researchCounts(yes, true)).toBe(true);
    expect(researchCounts(yes, false)).toBe(false);
  });

  it("isn't held up by a questionnaire nobody on it can answer: the parent is the only step", () => {
    expect(memberReady({ ...base, parent_consented_at: at }, false)).toBe(true);
    expect(memberReady({ ...base, parent_offline_consent_at: at }, false)).toBe(true);
    expect(memberReady({ ...base, parent_email: "p@x.com" }, false)).toBe(true);
    expect(memberReady({ ...base, parent_declined_at: at }, false)).toBe(false);
    expect(memberReady({ ...base, age: 21 }, false)).toBe(true);
  });

  it("is done on the card when the parent is", () => {
    expect(beforeStartMemberDone({ answered: false, needsAnswers: false, parent: "agreed" })).toBe(true);
    expect(beforeStartMemberDone({ answered: false, needsAnswers: false, parent: "waiting" })).toBe(false);
    expect(beforeStartMemberDone({ answered: false, needsAnswers: true, parent: "agreed" })).toBe(false);
    expect(beforeStartMemberDone({ answered: true, needsAnswers: true, parent: "not_needed" })).toBe(true);
  });
});

describe("researchCounts", () => {
  const agreed = { ...base, parent_consented_at: at, start_answered_at: at };
  it("needs the student's yes and, under 20, the parent's yes", () => {
    expect(researchCounts({ ...agreed, student_research_opt_in: true, parent_research_opt_in: true }, true)).toBe(true);
    expect(researchCounts({ ...agreed, student_research_opt_in: true, parent_research_opt_in: false }, true)).toBe(false);
    expect(researchCounts({ ...agreed, student_research_opt_in: false, parent_research_opt_in: true }, true)).toBe(false);
    expect(researchCounts({ ...base, student_research_opt_in: true, parent_research_opt_in: true }, true)).toBe(false);
  });
  it("needs only the student at 20 or older", () => {
    expect(researchCounts({ ...base, age: 22, student_research_opt_in: true }, true)).toBe(true);
  });
  it("stops counting when the parent withdraws", () => {
    expect(
      researchCounts({ ...agreed, parent_withdrawn_at: at, student_research_opt_in: true, parent_research_opt_in: true }, true),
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
  it("needs Thai name, element, problem, solution and 1 to 4 screenshots; English and the cover are optional", () => {
    const ok = {
      projectName: "ดินดี",
      element: "earth",
      problemTh: "ชุมชนไม่รู้ว่าน้ำบ่อมีสารหนู",
      description: "เครื่องวัดสารหนูราคาถูกสำหรับชุมชน",
      prototypeUrl: "",
      cover: "k/cover-x.jpg",
      screenshots: ["k/screenshot-x.png"],
    };
    expect(handInSchema.safeParse(ok).success).toBe(true);
    expect(handInSchema.safeParse({ ...ok, prototypeUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(handInSchema.safeParse({ ...ok, description: "สั้น" }).success).toBe(false);
    expect(handInSchema.safeParse({ ...ok, element: "metal" }).success).toBe(false);
    expect(handInSchema.safeParse({ ...ok, cover: "" }).success).toBe(true);
    expect(handInSchema.safeParse({ ...ok, screenshots: [] }).success).toBe(false);
    expect(handInSchema.safeParse({ ...ok, screenshots: ["a", "b", "c", "d", "e"] }).success).toBe(false);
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
  it("works for a year from when it is sent: a permalink (Big, 2026-12-06)", () => {
    const expires = parentLinkExpiry(now).toISOString();
    expect(expires).toBe("2027-12-02T03:00:00.000Z");
    expect(parentLinkLive(expires, new Date("2027-12-02T02:59:59Z"))).toBe(true);
    expect(parentLinkLive(expires, new Date("2027-12-02T03:00:00Z"))).toBe(false);
  });
  it("is dead with no expiry or a bad one", () => {
    expect(parentLinkLive(null, now)).toBe(false);
    expect(parentLinkLive("not a date", now)).toBe(false);
  });
  it("tells the parent the link doesn't expire, and escapes the name", () => {
    const email = buildElementalParentEmail({ nickname: "<b>มิว</b>", url: "https://example.com/x" });
    expect(email.html).toContain("ลิงก์นี้ไม่หมดอายุ");
    expect(email.html).not.toContain("<b>มิว</b>");
  });
  it("the staff reminder has its own subject and says older links may be dead", () => {
    const plain = buildElementalParentEmail({ nickname: "มิว", url: "https://example.com/x" });
    const reminder = buildElementalParentEmail({ nickname: "มิว", url: "https://example.com/x", reminder: true });
    expect(reminder.subject).not.toBe(plain.subject);
    expect(reminder.subject).toContain("ลิงก์ใหม่");
    expect(reminder.html).toContain("อีเมลฉบับก่อนอาจใช้ไม่ได้แล้ว");
    expect(plain.html).not.toContain("อีเมลฉบับก่อน");
  });
});

describe("the parent email: a short summary and one button (Big, 2026-12-01)", () => {
  const email = buildElementalParentEmail({ nickname: "มิว", url: "https://example.com/hackathon/elemental/parent/x" });
  const text = email.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

  it("summarises the event with the dates from facts.ts", () => {
    for (const row of parentSummaryRows("มิว")) {
      expect(text).toContain(row.label);
      expect(text).toContain(row.text);
    }
    expect(text).toContain(`เปิดงาน ${openingTh()} น.`);
    expect(text).toContain(`ส่งผลงานภายใน ${handInTh()} น.`);
    expect(text).toContain("Discord ในห้องกลุ่ม");
    expect(text).toContain("ไม่มีการคุยส่วนตัวแบบ 1:1 กับผู้ใหญ่");
  });

  it("has exactly one link, the button to the page, which says opening it agrees to nothing", () => {
    const links = [...email.html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)];
    expect(links.map((l) => [l[1], l[2]])).toEqual([["https://example.com/hackathon/elemental/parent/x", PARENT_EMAIL_BUTTON]]);
    expect(email.html).toContain(`กด &ldquo;${PARENT_AGREE_LABEL}&rdquo; ครั้งเดียวก็เสร็จค่ะ`);
    expect(text).toContain("การเปิดลิงก์อย่างเดียวยังไม่นับเป็นการยินยอม");
  });

  it("follows the parent copy rules: no em dash, never น้อง, ends in ค่ะ", () => {
    expect(email.html).not.toContain("\u2014");
    expect(email.subject).not.toContain("\u2014");
    expect(text).not.toContain("น้อง");
    expect(text).toContain("ค่ะ");
  });
});

describe("researchVoice: the student's research choice comes from their own Discord session (security review of #451)", () => {
  const D = "100000000000000001";
  const discordSession = { discordId: D, viaOAuth: true, otherOAuth: false };
  it("is the student's on a session signed in with the sign-up's Discord", () => {
    expect(researchVoice(D, discordSession)).toBe("student");
  });
  it("waits, and stays no, until a Discord is linked", () => {
    expect(researchVoice(null, discordSession)).toBe("no_discord");
    expect(researchVoice(null, { discordId: null, viaOAuth: false, otherOAuth: false })).toBe("no_discord");
  });
  it("isn't the account's when it signed in with the email code, even with the Discord on it", () => {
    expect(researchVoice(D, { ...discordSession, viaOAuth: false })).toBe("other_session");
  });
  it("isn't another Discord's, or an account's where OAuth could mean another provider", () => {
    expect(researchVoice(D, { ...discordSession, discordId: "100000000000000009" })).toBe("other_session");
    expect(researchVoice(D, { ...discordSession, discordId: null })).toBe("other_session");
    expect(researchVoice(D, { ...discordSession, otherOAuth: true })).toBe("other_session");
  });
  it("has student copy with no em dashes and never น้อง", () => {
    for (const line of [...Object.values(RESEARCH_VOICE_TH), RESEARCH_VOICE_LATER_TH]) {
      expect(line).not.toMatch(/—|น้อง/);
    }
  });
});

describe("no certificate without a parent's yes (Angpao, 2026-12-10)", () => {
  it("lets the team hand in while a parent hasn't answered, and stops it on a parent's no", () => {
    expect((["not_needed", "not_sent", "waiting", "agreed", "agreed_offline"] as const).map(parentBlocksHandIn)).toEqual([false, false, false, false, false]);
    expect((["declined", "withdrawn"] as const).map(parentBlocksHandIn)).toEqual([true, true]);
  });
  it("gives a certificate only to adults and members whose parent said yes", () => {
    expect((["not_needed", "agreed", "agreed_offline"] as const).map(certificateAllowed)).toEqual([true, true, true]);
    expect((["not_sent", "waiting", "declined", "withdrawn"] as const).map(certificateAllowed)).toEqual([false, false, false, false]);
  });
});
