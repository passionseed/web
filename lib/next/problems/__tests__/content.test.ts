import { ANNOYANCES, OWN_ANNOYANCE, SETTINGS, annoyance, annoyancesFor } from "../content";
import { BLANK, fillTool } from "../fill";
import { splitLine } from "../drawPaper";

const everything = [...ANNOYANCES, OWN_ANNOYANCE];
const wordsOf = (item: (typeof everything)[number]) => [
  item.label, item.happens, item.tool.name, ...item.tool.soft, ...item.tool.firm,
  ...item.today.map((choice) => choice.text), item.team.watch, item.team.count, item.team.ask,
  ...(item.tool.slots ?? []).flatMap((slot) => [slot.label, slot.placeholder]),
];

describe("annoyances", () => {
  it("gives every setting something to pick, with ids that never repeat", () => {
    for (const setting of SETTINGS) expect(annoyancesFor(setting.id).length).toBeGreaterThanOrEqual(3);
    expect(new Set(everything.map((item) => item.id)).size).toBe(everything.length);
  });

  it.each(everything.map((item) => [item.id, item] as const))("%s has a tool, choices and a first step", (_, item) => {
    expect(item.today).toHaveLength(4);
    expect(item.tool.soft.length).toBeGreaterThan(1);
    expect(item.tool.firm.length).toBeGreaterThan(1);
    expect(item.team.watch && item.team.count && item.team.ask).toBeTruthy();
    expect(Array.from(item.label).length).toBeLessThanOrEqual(44);
  });

  it("follows the house copy rules", () => {
    for (const text of everything.flatMap(wordsOf)) {
      expect(text).not.toMatch(/[—–]/);
      expect(text).not.toMatch(/น้องๆ|พาร์ตเนอร์|โซลูชัน/);
    }
  });

  it("never sends a team into a home", () => {
    for (const item of annoyancesFor("home")) expect(item.team.watch).toContain("ออนไลน์");
  });

  it("fills every token it knows and leaves a blank for the rest", () => {
    for (const item of everything) {
      for (const tone of ["soft", "firm"] as const) {
        const text = fillTool(item.tool, tone, "ค่ะ", {}).join("\n");
        expect(text).not.toMatch(/[{}]/);
        if (item.tool.slots?.length && item.tool[tone].join().match(/\{[a-z]+\}/)) expect(text).toContain(BLANK);
      }
    }
    const parcel = annoyance("parcel").tool;
    expect(fillTool(parcel, "soft", "ครับ", { spot: "หลังรั้ว" })[1]).toBe("ฝากไว้ที่ หลังรั้ว ได้เลยนะครับ");
    expect(fillTool(parcel, "soft", "ค่ะ", { spot: "หลังรั้ว" })[1]).toBe("ฝากไว้ที่ หลังรั้ว ได้เลยนะคะ");
  });

  it("falls back to the owner's own words for an unknown id", () => {
    expect(annoyance("nope").id).toBe("other");
  });

  it("splits a long line without losing a letter", () => {
    const line = "ห้ามจอดรถขวางหน้าร้านตลอดเวลา";
    expect(splitLine(line).join("")).toBe(line);
    expect(splitLine("ไม่เจอคำตอบ ถามได้เลยค่ะ")).toEqual(["ไม่เจอคำตอบ", "ถามได้เลยค่ะ"]);
  });

  // "ให้ลูกค้าเข้าออกหน่อยนะ" once broke into "ออกหน่อยนะ": please get out.
  it("keeps our own sign lines short enough not to break inside a word group", () => {
    for (const item of everything.filter(({ tool }) => tool.kind === "sign")) {
      for (const line of [...item.tool.soft, ...item.tool.firm]) {
        const plain = line.replace(/\{.*?\}/g, "").replace(/\p{Mn}/gu, "");
        if (!plain.includes(" ")) expect(Array.from(plain).length).toBeLessThanOrEqual(18);
      }
    }
  });
});
