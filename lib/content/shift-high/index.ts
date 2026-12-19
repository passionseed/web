import { SKILLS } from "./skills";
import type { Skill } from "./types";

export * from "./types";
export { BRANCHES, SKILLS } from "./skills";
export { STATIONS } from "./stations";

const SKILL_INDEX = new Map(SKILLS.map((skill) => [skill.id, skill]));

export function skillById(id: string): Skill | undefined {
  return SKILL_INDEX.get(id);
}
export { BELTS, beltByN } from "./belts";
export type { Belt } from "./belts";
export { LEVEL_RULE, MAP_INTRO, SAMPLE_SHIP, SHIP_RULE, SIGN_IN_TO_SEE_SHIP } from "./intro";
export type { IntroArt, IntroStep } from "./intro";
