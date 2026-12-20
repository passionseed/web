import { CORE_SKILLS, SKILLS, skillById } from "@/lib/content/shift-high";

import { currentZone, reachLine, skillReach, skillZone } from "../reach";

const skill = (id: string) => skillById(id)!;

describe("which skills a team sees now", () => {
  it("takes the stage from the ship, and the first stage without one", () => {
    expect(currentZone(null)).toBe(1);
    expect(currentZone(undefined)).toBe(1);
    expect(currentZone(1)).toBe(1);
    expect(currentZone(5)).toBe(2);
    expect(currentZone(9)).toBe(4);
    expect(currentZone(99)).toBe(1);
  });

  it("opens only the core skills of the current stage", () => {
    expect(skillReach(skill("find-people"), 1, 0)).toBe("open");
    expect(skillReach(skill("synthesis"), 1, 0)).toBe("next");
    expect(skillReach(skill("value-prop"), 1, 0)).toBe("ahead");
    expect(skillReach(skill("synthesis"), 2, 0)).toBe("behind");
  });

  it("keeps a passed stage's core skills open, and the weekly loop open from week 1", () => {
    expect(skillReach(skill("find-people"), 2, 0)).toBe("open");
    expect(skillReach(skill("user-test"), 1, 0)).toBe("open");
    expect(skillReach(skill("weekly-update"), 1, 0)).toBe("open");
    expect(skillReach(skill("ownership"), 1, 0)).toBe("open");
  });

  it("always shows a level a mentor gave", () => {
    expect(skillReach(skill("pitch-story"), 1, 1)).toBe("open");
    expect(skillReach(skill("synthesis"), 1, 2)).toBe("open");
  });

  it("opens 6 skills in week 1, all of them core", () => {
    const open = SKILLS.filter((sk) => skillReach(sk, 1, 0) === "open").map((sk) => sk.id);
    expect(open.length).toBe(6);
    for (const id of open) expect(CORE_SKILLS).toContain(id);
  });

  it("says in one line where a quiet skill opens", () => {
    expect(reachLine(skill("find-people"), "open")).toBeNull();
    expect(reachLine(skill("value-prop"), "ahead")).toContain("สถานี 5");
    expect(reachLine(skill("numbers"), "ahead")).toContain("Scale");
    expect(skillZone(skill("numbers"))).toBe(4);
  });
});
