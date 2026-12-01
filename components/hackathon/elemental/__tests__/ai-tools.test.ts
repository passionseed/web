import {
  AGE_GROUPS,
  AI_TOOLS_COPY,
  AI_TOOLS_RULES,
  allHrefs,
  NOT_RECOMMENDED,
  plainText,
  type AgeGroup,
  type Tool,
} from "../ai-tools";

const group = (id: AgeGroup["id"]) => AGE_GROUPS.find((g) => g.id === id)!;
const names = (g: AgeGroup) => g.tools.flatMap((t) => t.links.map((l) => l.name));
const toolText = (t: Tool) => [...t.links.flatMap((l) => [l.name, l.href]), plainText(t.free), plainText(t.use ?? [])].join(" ");

/** The split in Big's approved draft (2026-11-30). Moving a tool between groups must change this test too. */
const EVERYONE = ["GitHub Copilot", "OpenCode", "Lovable", "v0 by Vercel"];
const ADULTS = ["Google Antigravity", "Claude.ai", "Google AI Studio", "Freebuff", "Bolt.new", "Kilo Code", "Cline"];

describe("Elemental AI tools page", () => {
  it("shows everyone first, then 18+ only", () => {
    expect(AGE_GROUPS.map((g) => [g.id, g.minAge])).toEqual([
      ["everyone", 13],
      ["adults", 18],
    ]);
  });

  it("puts every tool in exactly one age group", () => {
    const all = AGE_GROUPS.flatMap(names);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual([...EVERYONE, ...ADULTS].sort());
    expect(names(group("everyone"))).toEqual(EVERYONE);
    expect(names(group("adults"))).toEqual(ADULTS);

    const ids = AGE_GROUPS.flatMap((g) => g.tools.map((t) => t.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never mentions an 18+ tool or its site in the everyone group", () => {
    const everyoneText = group("everyone").tools.map(toolText).join(" ").toLowerCase();
    for (const t of group("adults").tools) {
      for (const l of t.links) {
        expect(everyoneText).not.toContain(l.name.toLowerCase());
        expect(everyoneText).not.toContain(new URL(l.href).hostname);
      }
    }
  });

  it("says v0 is 16+ only", () => {
    const v0 = group("everyone").tools.find((t) => t.id === "v0")!;
    expect(v0.minAge).toBe(16);
    expect(plainText(v0.use ?? [])).toContain("อายุ 16 ปีขึ้นไปเท่านั้น");
  });

  it("gives the everyone group both columns and keeps the parent-permission line", () => {
    for (const t of group("everyone").tools) {
      expect(plainText(t.free).trim()).not.toBe("");
      expect(plainText(t.use ?? []).trim()).not.toBe("");
    }
    expect(group("everyone").note).toBe("อายุ 13 ปีขึ้นไป ถ้าต่ำกว่า 18 ปีต้องให้ผู้ปกครองอนุญาต");
    expect(group("adults").title).toBe("เฉพาะอายุ 18 ปีขึ้นไป");
  });

  it("keeps the three rules at the top", () => {
    expect(AI_TOOLS_COPY.rulesTitle).toBe("ก่อนเริ่ม 3 ข้อ");
    expect(AI_TOOLS_RULES).toHaveLength(3);
  });

  it("links every tool, and every link is https", () => {
    for (const g of AGE_GROUPS) for (const t of g.tools) expect(t.links.length).toBeGreaterThan(0);
    const hrefs = allHrefs();
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(new URL(href).protocol).toBe("https:");
  });

  it("has no em dashes anywhere", () => {
    const everything = JSON.stringify({ AI_TOOLS_COPY, AI_TOOLS_RULES, AGE_GROUPS, NOT_RECOMMENDED });
    expect(everything).not.toContain("—");
  });
});
