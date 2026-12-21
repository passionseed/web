import { SKILLS } from "./skills";
import type { Skill } from "./types";

export * from "./types";
export { BRANCHES, SKILLS } from "./skills";
import { STATIONS } from "./stations";
import type { Station } from "./types";

export { STATIONS };

const STATION_INDEX = new Map(STATIONS.map((station) => [station.n, station]));

export function stationByN(n: number): Station | undefined {
  return STATION_INDEX.get(n);
}

const SKILL_INDEX = new Map(SKILLS.map((skill) => [skill.id, skill]));

export function skillById(id: string): Skill | undefined {
  return SKILL_INDEX.get(id);
}
export { BELTS, beltByN } from "./belts";
export type { Belt } from "./belts";
export { LEVEL_RULE, MAP_INTRO, PACE, SAMPLE_SHIP, SHIP_RULE, JOIN_AND_FLY } from "./intro";
export type { IntroArt, IntroStep } from "./intro";
export { CORE_SKILLS, EVERY_WEEK_SKILLS, isCoreSkill } from "./core";
