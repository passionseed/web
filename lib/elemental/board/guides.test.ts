import { EVIDENCE_ZONES } from "./contract";
import { chatgptUrl, COLUMN_GUIDES, fillPrompt, GUIDE_FIELDS, MAX_LINK_PROMPT, promptFields } from "./guides";

describe("column guides", () => {
  it("has a guide with steps and prompts for every column", () => {
    for (const zone of EVIDENCE_ZONES) {
      const guide = COLUMN_GUIDES[zone];
      expect(guide.why).toBeTruthy();
      expect(guide.steps.length).toBeGreaterThan(0);
      expect(guide.steps.length).toBeLessThanOrEqual(4);
      expect(guide.prompts.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("only asks for blanks the panel knows, and keeps to the copy rules", () => {
    for (const guide of Object.values(COLUMN_GUIDES)) {
      for (const prompt of guide.prompts) {
        const names = [...prompt.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
        for (const name of names) expect(Object.keys(GUIDE_FIELDS)).toContain(name);
        expect(promptFields(prompt.text).length).toBeGreaterThan(0);
      }
      // No em dashes in user-facing copy (AGENTS.md).
      expect(JSON.stringify(guide)).not.toMatch(/—/);
    }
  });

  it("lists each blank once, in order", () => {
    expect(promptFields("{target} และ {problem} ของ {target} {unknown}")).toEqual(["target", "problem"]);
  });

  it("fills blanks, shows an empty one as …, and leaves unknown braces alone", () => {
    expect(fillPrompt("ช่วย {target} เรื่อง {problem} {x}", { target: " แม่ค้า ", problem: "" })).toBe("ช่วย แม่ค้า เรื่อง … {x}");
  });

  it("opens ChatGPT with the prompt, cut to a safe length", () => {
    expect(chatgptUrl("ถาม & ตอบ")).toBe(`https://chatgpt.com/?q=${encodeURIComponent("ถาม & ตอบ")}`);
    const long = "ก".repeat(MAX_LINK_PROMPT + 50);
    expect(decodeURIComponent(chatgptUrl(long).split("?q=")[1])).toHaveLength(MAX_LINK_PROMPT);
  });
});
