/**
 * Round 1's core skills (Big, 20 Dec 2026: "you pick the core skills").
 * They no longer gate what a team can open: every skill of the team's current stage is open.
 * The list only orders the mentor page (core first) and tags "รอบ 1" in the curriculum.
 * Picked for stations 1 to 6 plus the weekly build-and-team loop every team runs from week 1.
 */
export const CORE_SKILLS: readonly string[] = [
  "find-people",
  "segment",
  "root-cause",
  "value-prop",
  "test-before-build",
  "user-test",
  "weekly-update",
  "ownership",
];

export function isCoreSkill(id: string): boolean {
  return CORE_SKILLS.includes(id);
}

/** Core skills every team practises from week 1, whatever its stage: the build-and-team loop. */
export const EVERY_WEEK_SKILLS: readonly string[] = ["user-test", "weekly-update", "ownership"];
