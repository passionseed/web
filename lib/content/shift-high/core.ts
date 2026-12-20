/**
 * The skills mentors grant in SHIFT High round 1 (Big, 20 Dec 2026: "you pick the core skills").
 * The other skills stay in the curriculum as the whole road, and switch on in later rounds.
 * Picked for stations 1 to 6 plus the weekly build-and-team loop every team runs from week 1.
 */
export const CORE_SKILLS: readonly string[] = [
  "find-people",
  "mom-test",
  "evidence-log",
  "segment",
  "workaround-hunt",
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
