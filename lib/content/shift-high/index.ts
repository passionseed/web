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
