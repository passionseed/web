import { EMPTY_DRAFT, allowedStep, costWords, readDraft, stepDone, titleOf, todayOf, type ProblemDraft } from "../draft";

const full: ProblemDraft = { ...EMPTY_DRAFT, kindId: "wrong-table", days: [1], timesPerDay: 2, minutesEach: 5, bahtEach: 0, todayId: "memory", freeTimes: ["morning"] };

describe("telling a problem", () => {
  it("survives a reload, and a broken save becomes an empty one", () => {
    expect(readDraft(JSON.stringify(full))).toEqual(full);
    for (const raw of [null, "", "{", "null", "[]", '{"days":"x"}']) expect(readDraft(raw).days).toEqual([]);
  });

  it("never lets a link skip a question", () => {
    expect(allowedStep(EMPTY_DRAFT, "check")).toBe("pick");
    expect(allowedStep({ ...full, minutesEach: null }, "check")).toBe("cost");
    expect(allowedStep(full, "check")).toBe("check");
    expect(allowedStep(full, "often")).toBe("often");
  });

  it("stops a phone number or a link where it's typed", () => {
    expect(stepDone({ ...EMPTY_DRAFT, kindId: "other", ownTitle: "ลูกค้าลืมร่ม" }, "pick")).toBe(true);
    expect(stepDone({ ...EMPTY_DRAFT, kindId: "other", ownTitle: "โทร 081 234 5678" }, "pick")).toBe(false);
    expect(stepDone({ ...full, todayId: "typed", todayText: "ดูที่ www.x.com" }, "today")).toBe(false);
  });

  it("says it back in the owner's words", () => {
    expect(titleOf(full)).toBe("จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ");
    expect(todayOf(full)).toBe("จำเอา ไม่ได้จด");
    expect(costWords({ minutesEach: 10, bahtEach: 1500 })).toBe("เสียราว 10 นาที กับ 1,500 บาท");
    expect(costWords({ minutesEach: 0, bahtEach: 0 })).toBe("ยังไม่แน่ใจว่าเสียเท่าไหร่");
  });
});
