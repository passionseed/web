/** SHIFT High skill tree and map: content types. Content lives in code; grants live in the database. */

export type BranchId = string;

export type SkillLevel = {
  /** 1-based. The last level of a skill is its Max. */
  level: number;
  /** Short Thai title, e.g. "ถามเรื่องที่เกิดขึ้นจริง". */
  title: string;
  /** What the student can do at this level, one Thai sentence. */
  canDo: string;
  /** What a mentor must see before granting this level, one Thai sentence. Observable, not a feeling. */
  evidence: string;
};

export type Skill = {
  /** kebab-case, stable forever: grants in the database point at it. */
  id: string;
  branch: BranchId;
  /** Thai name students see. */
  name: string;
  nameEn: string;
  /** A plain Thai gloss for jargon in the name, shown small under it where the skill is first read. */
  gloss?: string;
  /** What this skill is, in everyday Thai anyone can follow (a parent, a 13-year-old). One short sentence. */
  what?: string;
  /** Why this skill matters, one Thai sentence. */
  why: string;
  /** 2 to 6 levels. Depth differs per skill. */
  levels: SkillLevel[];
  /** Skill ids (any level) that should come first. */
  requires?: string[];
  /** Map station numbers (1-12) that train this skill. */
  stations: number[];
  /** The question a mentor asks so the student finds the gap without being told they are wrong. Thai. */
  mentorAsks: string;
  /** Existing PassionSeed lessons to learn from. */
  learn?: { label: string; href: string }[];
};

export type Branch = {
  id: BranchId;
  name: string;
  nameEn: string;
  /** One Thai sentence. */
  blurb: string;
};

export type Station = {
  /** 1-12 */
  n: number;
  planet: 1 | 2 | 3 | 4;
  /** Short English name of the station (Big's own startup terms), what teams say out loud ("we're at ..."). */
  name: string;
  /** The station's question, Thai, short. */
  question: string;
  /** So what: why this station matters, one Thai sentence. */
  soWhat: string;
  /** What the mentor asks instead of saying "you're wrong". Thai. */
  mentorAsks: string;
  /**
   * How we help at this station, said by P'Seed in the first person, in spoken Thai. `now` is one
   * resource or action the team can use right now; `next` is what a mentor will do with them at the
   * next team session. Only real help: team sessions, question sets, lessons, AI tools. DRAFT until Big rewrites them.
   */
  seed: { now: string; next: string };
  /** Checks to clear the station, Thai, 2-3 items. */
  cleared: string[];
  /** Skill ids this station trains. */
  skills: string[];
};
