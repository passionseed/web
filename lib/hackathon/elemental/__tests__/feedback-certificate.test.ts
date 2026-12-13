import {
  CERT_COPY,
  certificateFilename,
  certificateSerial,
  eventDatesTh,
  isCertificateFormat,
  printable,
  teamLine,
} from "../certificate";
import {
  FEEDBACK_STEPS,
  QUESTIONS,
  STEP_COUNT,
  certificateNameSchema,
  finalAnswersSchema,
  firstMissing,
  saveFeedbackSchema,
} from "../feedback";
import { nps, summarizeFeedback } from "../feedback-summary";

const FULL = {
  overall: 5,
  recommend: 9,
  reasons: ["real_problem", "time"],
  projectStage: "working",
  confidence: 4,
  helped: ["mentors", "island"],
  continueProject: "own",
  supportInterest: "yes",
};

describe("Elemental feedback form", () => {
  it("has one step per element, Earth to Aether, then the name", () => {
    expect(STEP_COUNT).toBe(6);
    expect(FEEDBACK_STEPS.map((s) => s.element)).toEqual(["earth", "water", "air", "fire", "aether"]);
  });

  it("gives every question its own game", () => {
    for (const q of QUESTIONS) expect(q.widget).toBeTruthy();
  });

  it("caps the reason map at five links", () => {
    expect(finalAnswersSchema.safeParse({ ...FULL, reasons: ["real_problem", "team", "mentors", "owners", "fun", "time"] }).success).toBe(false);
    expect(finalAnswersSchema.safeParse({ ...FULL, reasons: [] }).success).toBe(false);
  });

  it("never asks for a name, school or contact", () => {
    const ids = QUESTIONS.map((q) => q.id.toLowerCase());
    for (const banned of ["name", "school", "phone", "email", "line", "parent"]) {
      expect(ids.some((id) => id.includes(banned))).toBe(false);
    }
  });

  it("points at the first unanswered required question on a step, skipping open questions", () => {
    expect(firstMissing(0, {})?.id).toBe("overall");
    expect(firstMissing(0, { overall: 4 })?.id).toBe("recommend");
    expect(firstMissing(0, { overall: 4, recommend: 0 })).toBeNull();
    expect(firstMissing(1, { reasonOther: "x" })?.id).toBe("reasons");
    expect(firstMissing(3, { helped: ["mentors"] })).toBeNull();
    expect(firstMissing(9, {})).toBeNull();
  });

  it("accepts a finished form and drops unknown keys", () => {
    const parsed = finalAnswersSchema.parse({ ...FULL, school: "x" });
    expect(parsed).not.toHaveProperty("school");
    expect(finalAnswersSchema.safeParse({ ...FULL, overall: undefined }).success).toBe(false);
  });

  it("rejects out-of-range scales, unknown options and too many picks", () => {
    expect(finalAnswersSchema.safeParse({ ...FULL, overall: 6 }).success).toBe(false);
    expect(finalAnswersSchema.safeParse({ ...FULL, recommend: 11 }).success).toBe(false);
    expect(finalAnswersSchema.safeParse({ ...FULL, projectStage: "launched" }).success).toBe(false);
    expect(finalAnswersSchema.safeParse({ ...FULL, helped: ["mentors", "island", "ws_build", "ai_tools"] }).success).toBe(false);
    expect(finalAnswersSchema.safeParse({ ...FULL, helped: ["mentors", "mentors"] }).success).toBe(false);
  });

  it("saves a partial draft but needs every required answer to submit", () => {
    expect(saveFeedbackSchema.safeParse({ action: "draft", step: 1, answers: { overall: 3 } }).success).toBe(true);
    expect(saveFeedbackSchema.safeParse({ action: "draft", step: 6, answers: {} }).success).toBe(false);
    expect(saveFeedbackSchema.safeParse({ action: "submit", answers: { overall: 3 }, certificateName: "Mint" }).success).toBe(false);
    expect(saveFeedbackSchema.safeParse({ action: "submit", answers: FULL, certificateName: "Mint" }).success).toBe(true);
  });
});

describe("certificate name", () => {
  it("tidies spaces and keeps Thai marks", () => {
    expect(certificateNameSchema.parse("  ณัฐณิชา   ใจดี ")).toBe("ณัฐณิชา ใจดี");
    expect(certificateNameSchema.parse("Mary-Jane O'Neil Jr.")).toBe("Mary-Jane O'Neil Jr.");
  });

  it("rejects too short, too long, digits, emoji and links", () => {
    for (const bad of ["ก", "a".repeat(61), "Mint2008", "Mint 🔥", "https://x.co", "-Mint"]) {
      expect(certificateNameSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("feedback totals for staff", () => {
  it("computes NPS from 0 to 10 answers", () => {
    expect(nps([])).toBeNull();
    expect(nps([10, 9, 8, 6])).toBe(25);
    expect(nps([0, 3])).toBe(-100);
  });

  it("returns counts only, never the open-text answers", () => {
    const summary = summarizeFeedback([
      { ...FULL, canDoNow: "a private story" },
      { ...FULL, overall: 3, recommend: 5, helped: ["mentors"], canDoNow: "   " },
    ]);
    expect(summary.total).toBe(2);
    expect(summary.nps).toBe(0);
    const overall = summary.questions.find((q) => q.id === "overall");
    expect(overall).toMatchObject({ kind: "scale", answered: 2, average: 4 });
    const helped = summary.questions.find((q) => q.id === "helped");
    expect(helped?.kind === "multi" && helped.counts.find((c) => c.value === "mentors")?.count).toBe(2);
    const text = summary.questions.find((q) => q.id === "canDoNow");
    expect(text).toEqual({ kind: "text", id: "canDoNow", th: expect.any(String), answered: 1 });
    expect(JSON.stringify(summary)).not.toContain("private story");
  });
});

describe("certificate copy helpers", () => {
  it("prints the event dates in Thai with the Buddhist year", () => {
    expect(eventDatesTh()).toBe("4 ถึง 12 ธันวาคม 2569");
  });

  it("has no em dashes in the copy", () => {
    expect(Object.values(CERT_COPY).join(" ")).not.toContain("—");
  });

  it("drops emoji and shortens long text", () => {
    expect(printable("ทีม 🔥 ไฟลุก", 40)).toBe("ทีม ไฟลุก");
    expect([...printable("a".repeat(50), 10)]).toHaveLength(10);
  });

  it("does not double the word team", () => {
    expect(teamLine("น้ำใส")).toBe("ทีม น้ำใส");
    expect(teamLine("ทีมน้ำใส")).toBe("ทีมน้ำใส");
    expect(teamLine("Team Rocket")).toBe("Team Rocket");
  });

  it("makes serials, filenames and format checks", () => {
    expect(certificateSerial("7f3a9cdeadbeef")).toBe("EL26-7F3A9C");
    expect(certificateFilename("pdf")).toBe("elemental-certificate.pdf");
    expect(isCertificateFormat("story")).toBe(true);
    expect(isCertificateFormat("svg")).toBe(false);
  });
});

describe("late hand-in (Angpao, 2026-12-13)", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { HAND_IN_DEADLINE, handInAllowed, lateHandIn } = require("@/lib/hackathon/elemental/research");
  const before = new Date(HAND_IN_DEADLINE.getTime() - 60_000);
  const after = new Date(HAND_IN_DEADLINE.getTime() + 60_000);
  it("is never late before the deadline", () => {
    expect(lateHandIn(null, before)).toBe(false);
    expect(handInAllowed(null, before)).toBe(true);
  });
  it("after the deadline, opens for a team with no hand-in or a late one, not for one that made the deadline", () => {
    expect(handInAllowed(null, after)).toBe(true);
    expect(handInAllowed(after.toISOString(), new Date(after.getTime() + 60_000))).toBe(true);
    expect(handInAllowed(before.toISOString(), after)).toBe(false);
  });
});
