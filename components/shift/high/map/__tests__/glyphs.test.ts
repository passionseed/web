import { SKILLS } from "@/lib/content/shift-high";

import { SKILL_GLYPHS } from "../glyphs";

describe("SHIFT High skill glyphs", () => {
  it("has one glyph for every skill, and none for skills that no longer exist", () => {
    const ids = SKILLS.map((s) => s.id).sort();
    expect(Object.keys(SKILL_GLYPHS).sort()).toEqual(ids);
  });
});
