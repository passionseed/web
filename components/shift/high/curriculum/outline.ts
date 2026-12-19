import {
  BELTS,
  BRANCHES,
  SKILLS,
  STATIONS,
  skillById,
  type Belt,
  type Branch,
  type Skill,
  type Station,
} from "@/lib/content/shift-high";
import { ZONES } from "@/lib/shift-high/sky";

/**
 * The SHIFT High curriculum as one ordered outline: the 4 zones in journey order, each with its
 * stations and the belt that closes it, then every skill grouped by branch. Pure, so the page and
 * its test read the same shape.
 */

export const zoneAnchor = (n: number) => `zone-${n}`;
export const beltAnchor = (n: number) => `belt-${n}`;
export const stationAnchor = (n: number) => `station-${n}`;
export const branchAnchor = (id: string) => `branch-${id}`;
export const skillAnchor = (id: string) => `skill-${id}`;
export const SKILLS_ANCHOR = "skills";

export type CurriculumZone = {
  n: number;
  name: string;
  /** Plain Thai for an English zone name, e.g. Scale. */
  gloss?: string;
  stations: Station[];
  /** The belt between this zone and the next; the last zone has none. */
  belt?: Belt;
  /** Name of the zone the belt leads into. */
  nextName?: string;
};

export type CurriculumBranch = Branch & { skills: Skill[] };

export function curriculumZones(): CurriculumZone[] {
  return ZONES.map((zone) => {
    const belt = BELTS.find((b) => b.from === zone.n);
    return {
      n: zone.n,
      name: zone.name,
      gloss: zone.gloss,
      stations: STATIONS.filter((st) => st.planet === zone.n).sort((a, b) => a.n - b.n),
      belt,
      nextName: belt ? ZONES.find((z) => z.n === belt.to)?.name : undefined,
    };
  });
}

export function curriculumBranches(): CurriculumBranch[] {
  return BRANCHES.map((branch) => ({ ...branch, skills: SKILLS.filter((sk) => sk.branch === branch.id) })).filter(
    (branch) => branch.skills.length > 0,
  );
}

/** Skills a station trains, in its own order, skipping ids that no longer exist. */
export function stationSkills(station: Station): Skill[] {
  return station.skills.flatMap((id) => skillById(id) ?? []);
}

/** Skills that should come first, skipping ids that no longer exist. */
export function requiredSkills(skill: Skill): Skill[] {
  return (skill.requires ?? []).flatMap((id) => skillById(id) ?? []);
}

/** "1 ถึง 4", or one number when a zone has a single station. */
export function stationRange(zone: CurriculumZone): string {
  const first = zone.stations[0]?.n;
  const last = zone.stations[zone.stations.length - 1]?.n;
  if (first === undefined) return "";
  return first === last ? `${first}` : `${first} ถึง ${last}`;
}
