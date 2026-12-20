import { SKILLS, skillById } from "@/lib/content/shift-high";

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

  it("opens every skill of the current stage, core or not", () => {
    expect(skillReach(skill("find-people"), 1, 0)).toBe("open");
    expect(skillReach(skill("white-space"), 1, 0)).toBe("open");
    expect(skillReach(skill("value-prop"), 1, 0)).toBe("ahead");
    expect(skillReach(skill("white-space"), 2, 0)).toBe("behind");
  });

  it("keeps a passed stage's core skills open, and the weekly loop open from week 1", () => {
    expect(skillReach(skill("find-people"), 2, 0)).toBe("open");
    expect(skillReach(skill("user-test"), 1, 0)).toBe("open");
    expect(skillReach(skill("weekly-update"), 1, 0)).toBe("open");
    expect(skillReach(skill("ownership"), 1, 0)).toBe("open");
  });

  it("always shows a level a mentor gave", () => {
    expect(skillReach(skill("pitch-story"), 1, 1)).toBe("open");
    expect(skillReach(skill("white-space"), 2, 2)).toBe("open");
  });

  it("opens 7 skills in week 1: stage 1's skills and the weekly loop", () => {
    const open = SKILLS.filter((sk) => skillReach(sk, 1, 0) === "open").map((sk) => sk.id);
    expect(open.sort()).toEqual(
      ["find-people", "segment", "root-cause", "white-space", "user-test", "weekly-update", "ownership"].sort(),
    );
  });

  it("says in one line where a quiet skill opens", () => {
    expect(reachLine(skill("find-people"), "open")).toBeNull();
    expect(reachLine(skill("white-space"), "behind")).toContain("ผ่านมาแล้ว");
    expect(reachLine(skill("value-prop"), "ahead")).toContain("สถานี 5");
    expect(reachLine(skill("numbers"), "ahead")).toContain("Scale");
    expect(skillZone(skill("numbers"))).toBe(4);
  });
});
