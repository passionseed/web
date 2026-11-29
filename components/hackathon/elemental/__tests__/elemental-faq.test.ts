import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { demoDayTh, elementalFaq, handInTh, workshopSlots, workshopTimesTh } from "../elemental-faq";
import { thaiDayDate } from "../journey-steps";

describe("elementalFaq", () => {
  const faq = elementalFaq();

  it("is five questions, each with an answer and no em dashes", () => {
    expect(faq).toHaveLength(5);
    for (const { q, a } of faq) {
      expect(q.trim()).not.toBe("");
      expect(a.trim()).not.toBe("");
      expect(q).not.toContain("—");
      expect(a).not.toContain("—");
    }
  });

  it("never offers a private 1:1 channel between an adult and a student", () => {
    for (const { a } of faq) {
      expect(a).not.toMatch(/1:1|ตัวต่อตัว|ส่วนตัว|DM|ทักแชท/);
    }
  });

  it("takes the solo price from facts.ts", () => {
    const solo = faq.find((f) => f.q === "มาคนเดียวได้ไหม");
    expect(solo?.a).toContain(`฿${ELEMENTAL.priceBaht}`);
  });

  it("lists every workshop from the schedule, grouped by day", () => {
    const workshops = ELEMENTAL.schedule.filter((s) => s.kind === "workshop");
    expect(workshopSlots()).toEqual(workshops);
    for (const w of workshops) {
      expect(workshopTimesTh()).toContain(thaiDayDate(w.date));
      if (w.time) expect(workshopTimesTh()).toContain(w.time);
    }
    // Today's schedule (Angpao's poster, 2026-11-27).
    expect(workshopTimesTh()).toBe("ส. 5 ธ.ค. 10:00 และ 19:00, อา. 6 ธ.ค. 19:00");

    const busy = faq.find((f) => f.q === "ต้องว่างทุกวันไหม");
    expect(busy?.a).toContain(`มีเวิร์กช็อปสด ${workshops.length} ครั้ง (${workshopTimesTh()})`);
    expect(busy?.a).toContain(`ส่งผลงานภายใน ${handInTh()}`);
  });

  it("takes the hand-in from the last deadline in the schedule", () => {
    const handIn = ELEMENTAL.schedule.filter((s) => s.kind === "due").at(-1)!;
    expect(handIn.th).toBe("ส่งผลงาน");
    expect(handInTh()).toBe(`${thaiDayDate(handIn.date)} ${handIn.time}`);
    expect(handInTh()).toBe("พฤ. 10 ธ.ค. 23:00");
  });

  it("takes the Demo Day date, time, venue and who from facts.ts", () => {
    const d = ELEMENTAL.demoDay;
    expect(demoDayTh()).toBe(`${thaiDayDate(d.date)} ${d.time} ที่${d.venueTh} ${d.whoTh}`);
    expect(demoDayTh()).toBe("ส. 12 ธ.ค. 13:00–17:00 ที่ตึก CSII จุฬาฯ เฉพาะผลงานที่ได้รับเชิญ");

    const chula = faq.find((f) => f.q === "ต้องไปจุฬาฯ ไหม");
    expect(chula?.a).toContain(`Demo Day ${demoDayTh()}`);
    expect(chula?.a.endsWith("และไม่บังคับ")).toBe(d.optional);
  });
});
