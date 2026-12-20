import { CORE_SKILLS, SKILLS, isCoreSkill } from "../index";

describe("round 1 core skills", () => {
  it("are 8 to 12 real skills, each once", () => {
    expect(CORE_SKILLS.length).toBeGreaterThanOrEqual(8);
    expect(CORE_SKILLS.length).toBeLessThanOrEqual(12);
    expect(new Set(CORE_SKILLS).size).toBe(CORE_SKILLS.length);
    for (const id of CORE_SKILLS) expect(SKILLS.map((s) => s.id)).toContain(id);
  });
  it("answers isCoreSkill", () => {
    expect(isCoreSkill("find-people")).toBe(true);
    expect(isCoreSkill("pitch-story")).toBe(false);
  });
});
