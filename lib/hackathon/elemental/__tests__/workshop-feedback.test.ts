import {
  checkWorkshopFeedback,
  openWorkshops,
  summarizeWorkshopFeedback,
  TEXT_MAX,
  type WorkshopFeedbackRow,
} from "../workshop-feedback";

const ID = "3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a43";
const ok = { workshop: "interview", responseId: ID, overall: 5, usefulness: 4, pace: "right" };

describe("checkWorkshopFeedback", () => {
  it("accepts a full answer and trims text", () => {
    const r = checkWorkshopFeedback({ ...ok, best: "  การตั้งคำถาม ", improve: "", teamName: " ทีมไฟ " });
    expect(r).toEqual({
      ok: true,
      value: { workshop: "interview", responseId: ID, overall: 5, usefulness: 4, pace: "right", best: "การตั้งคำถาม", improve: null, teamName: "ทีมไฟ" },
    });
  });

  it("refuses unknown workshops, bad ids, scores and paces", () => {
    expect(checkWorkshopFeedback({ ...ok, workshop: "nope" }).ok).toBe(false);
    expect(checkWorkshopFeedback({ ...ok, responseId: "x" }).ok).toBe(false);
    expect(checkWorkshopFeedback({ ...ok, overall: 6 }).ok).toBe(false);
    expect(checkWorkshopFeedback({ ...ok, usefulness: 2.5 }).ok).toBe(false);
    expect(checkWorkshopFeedback({ ...ok, pace: "medium" }).ok).toBe(false);
    expect(checkWorkshopFeedback(null).ok).toBe(false);
  });

  it("refuses text that is too long", () => {
    expect(checkWorkshopFeedback({ ...ok, best: "ก".repeat(TEXT_MAX + 1) }).ok).toBe(false);
    expect(checkWorkshopFeedback({ ...ok, teamName: 42 }).ok).toBe(false);
  });
});

describe("openWorkshops", () => {
  it("lists started workshops newest first", () => {
    expect(openWorkshops(new Date("2026-12-05T12:59:00+07:00"))).toEqual([]);
    expect(openWorkshops(new Date("2026-12-05T13:00:00+07:00")).map((w) => w.key)).toEqual(["interview"]);
    expect(openWorkshops(new Date("2026-12-05T19:30:00+07:00")).map((w) => w.key)).toEqual(["build", "interview"]);
  });
});

describe("summarizeWorkshopFeedback", () => {
  it("averages scores and counts pace per workshop", () => {
    const row = (o: Partial<WorkshopFeedbackRow>): WorkshopFeedbackRow => ({
      workshop: "interview", overall: 5, usefulness: 5, pace: "right", best: null, improve: null, teamName: null, createdAt: "2026-12-05T07:00:00Z", ...o,
    });
    const [interview, build] = summarizeWorkshopFeedback([
      row({ overall: 4, usefulness: 3, createdAt: "2026-12-05T07:00:00Z" }),
      row({ overall: 5, usefulness: 4, pace: "fast", createdAt: "2026-12-05T08:00:00Z" }),
      row({ workshop: "build", overall: 3 }),
    ]);
    expect(interview.count).toBe(2);
    expect(interview.overallAvg).toBe(4.5);
    expect(interview.usefulnessAvg).toBe(3.5);
    expect(interview.pace).toEqual({ slow: 0, right: 1, fast: 1 });
    expect(interview.rows[0].createdAt).toBe("2026-12-05T08:00:00Z");
    expect(build.count).toBe(1);
  });

  it("gives null averages when nobody answered", () => {
    expect(summarizeWorkshopFeedback([])[2].overallAvg).toBeNull();
  });
});
