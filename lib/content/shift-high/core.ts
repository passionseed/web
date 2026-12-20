/**
 * The skills mentors grant in SHIFT High round 1 (Big, 20 Dec 2026: "you pick the core skills").
 * The other skills stay in the curriculum as the whole road, and switch on in later rounds.
 * Picked for stations 1 to 6 (find-people now holds mom-test, evidence-log and workaround-hunt) plus the weekly build-and-team loop every team runs from week 1.
 */
export const CORE_SKILLS: readonly string[] = [
  "find-people",
  "segment",
  "root-cause",
  "value-prop",
  "test-before-build",
  "scope-mvp",
  "user-test",
  "weekly-update",
  "ownership",
];

export function isCoreSkill(id: string): boolean {
  return CORE_SKILLS.includes(id);
}

/** Core skills every team practises from week 1, whatever its stage: the build-and-team loop. */
export const EVERY_WEEK_SKILLS: readonly string[] = ["user-test", "weekly-update", "ownership"];
