import { EVIDENCE_ZONES } from "./contract";
import { chatgptUrl, COLUMN_GUIDES } from "./guides";

describe("column guides", () => {
  it("has a guide with steps and one coach prompt for every column", () => {
    for (const zone of EVIDENCE_ZONES) {
      const guide = COLUMN_GUIDES[zone];
      expect(guide.why).toBeTruthy();
      expect(guide.steps.length).toBeGreaterThan(0);
      expect(guide.steps.length).toBeLessThanOrEqual(4);
      expect(guide.prompt.label).toBeTruthy();
    }
  });

  it("coaches instead of doing the work, and keeps to the copy rules", () => {
    for (const guide of Object.values(COLUMN_GUIDES)) {
      // Every prompt tells ChatGPT not to do the student's work and to end on one action.
      expect(guide.prompt.text).toContain("ห้ามทำงานแทนฉัน");
      expect(guide.prompt.text).toContain("สิ่งที่ฉันควรทำวันนี้ 1 อย่าง");
      // No blanks left for anyone to fill.
      expect(guide.prompt.text).not.toMatch(/[{}]/);
      // No em dashes in user-facing copy (AGENTS.md).
      expect(JSON.stringify(guide)).not.toMatch(/—/);
    }
  });

  it("opens ChatGPT with the prompt", () => {
    expect(chatgptUrl("ถาม & ตอบ")).toBe(`https://chatgpt.com/?q=${encodeURIComponent("ถาม & ตอบ")}`);
  });
});
