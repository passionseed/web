/** Pure helpers for SHIFT High skill levels. No database, no React. */

export type SkillGrant = {
  id: string;
  skillId: string;
  level: number;
  evidence: string;
  grantedBy: string | null;
  createdAt: string;
};

/** Roles that may grant levels and move any student's ship. */
export const MENTOR_ROLES = ["admin", "instructor", "TA", "passion-seed-team"] as const;

export function isMentorRole(role: string): boolean {
  return (MENTOR_ROLES as readonly string[]).includes(role);
}

/** The highest live level per skill. Skills with no grant are absent. */
export function currentLevels(grants: Pick<SkillGrant, "skillId" | "level">[]): Map<string, number> {
  const levels = new Map<string, number>();
  for (const g of grants) {
    if (g.level > (levels.get(g.skillId) ?? 0)) levels.set(g.skillId, g.level);
  }
  return levels;
}

/** A level is valid when the skill has it. */
export function isValidLevel(levelCount: number, level: number): boolean {
  return Number.isInteger(level) && level >= 1 && level <= levelCount;
}

export const EVIDENCE_MAX = 500;

/** Trims and checks a mentor's evidence note. Returns null when it can't be saved. */
export function cleanEvidence(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text || text.length > EVIDENCE_MAX) return null;
  return text;
}

export function isValidStation(station: number): boolean {
  return Number.isInteger(station) && station >= 1 && station <= 12;
}

/** Who may open a student's tree: themselves, mentors, or anyone once the student picked "link". */
export function canSeeTree(visibility: "mentors" | "link", viewer: { isOwner: boolean; isMentor: boolean }): boolean {
  return visibility === "link" || viewer.isOwner || viewer.isMentor;
}
