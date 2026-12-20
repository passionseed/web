/**
 * Which skills a team can work on now (Big, 20 Dec 2026: thirty at once is too much in week 1).
 * The map shows the skills of the team's current stage, and of those only round 1's core skills.
 * A skill a mentor already gave a level to always shows as earned.
 */
import { EVERY_WEEK_SKILLS, isCoreSkill, STATIONS } from "@/lib/content/shift-high";

import { homeStation, ZONES } from "./sky";

/**
 * - open: shown with its level ring and counter
 * - next: in this stage, but not a round 1 core skill ("opens next round")
 * - ahead: in a stage the ship has not reached yet
 * - behind: in a stage the ship has already passed
 */
export type Reach = "open" | "next" | "ahead" | "behind";

type SkillInput = { id: string; stations: number[] };

const ZONE_OF = new Map(STATIONS.map((st) => [st.n, st.planet as number]));

/** The team's stage: its ship's zone, or the first when there is no ship (signed out, or not placed yet). */
export function currentZone(station: number | null | undefined): number {
  return (station != null && ZONE_OF.get(station)) || 1;
}

/** The stage a skill belongs to: its home station's zone. */
export function skillZone(skill: SkillInput): number {
  const home = homeStation(skill);
  return (home !== undefined && ZONE_OF.get(home)) || 1;
}

export function skillReach(skill: SkillInput, zone: number, level: number): Reach {
  if (level > 0) return "open";
  // The weekly build-and-team loop runs from week 1; a passed stage's core skill can still be earned.
  if (EVERY_WEEK_SKILLS.includes(skill.id)) return "open";
  const own = skillZone(skill);
  if (own < zone && isCoreSkill(skill.id)) return "open";
  if (own > zone) return "ahead";
  if (own < zone) return "behind";
  return isCoreSkill(skill.id) ? "open" : "next";
}

/** The quiet word beside a skill that is not open yet. */
export const REACH_TAG: Record<Exclude<Reach, "open">, string> = {
  next: "เปิดรอบหน้า",
  ahead: "ยังไม่ถึง",
  behind: "ผ่านมาแล้ว",
};

const zoneName = (n: number) => {
  const zone = ZONES.find((z) => z.n === n);
  return zone ? `${zone.name}${zone.gloss ? ` (${zone.gloss})` : ""}` : "";
};

/** One line for a skill's sheet: when it opens, or why it is quiet. Null when it is open. */
export function reachLine(skill: SkillInput, reach: Reach): string | null {
  if (reach === "open") return null;
  if (reach === "next") return "เปิดรอบหน้า รอบนี้ฝึกสกิลหลักก่อน";
  const where = `ช่วง ${zoneName(skillZone(skill))}`;
  if (reach === "behind") return `สกิลของ${where} ที่ยานผ่านมาแล้ว`;
  return `เปิดเมื่อยานถึง${where} ที่สถานี ${homeStation(skill)}`;
}
