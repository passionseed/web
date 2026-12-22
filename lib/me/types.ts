/** What /me draws. Built from the database (load.ts, programs.ts) or from made-up teams (demo.ts). */

import type { LoopTeam, Note } from "@/lib/shift-high/loop";

export type MeLink = { href: string; label: string };

/** A person as the team page shows them: first name only, because students are minors. */
export type Person = { id: string; name: string; avatarUrl: string | null };

// ── A SHIFT High student ─────────────────────────────────────────────────────

/** The one thing to do this week. */
export type Week = {
  /** What just happened that changes what to do, e.g. an answer waiting for a mentor. */
  status: string | null;
  task: string;
  why: string | null;
  /** The mentor's words on work that was sent back: the thing to fix. */
  sentBack: string | null;
  action: MeLink | null;
  links: MeLink[];
  /** The team's invite path, when the thing to do is to bring friends in. */
  invite: string | null;
};

export type Talk = {
  /** The talk the team has booked. */
  booked: string | null;
  /** Free times the team can book, soonest first. */
  times: MeLink[];
  /** The round's next session. */
  session: string | null;
  discord: string | null;
};

export type Lately = { key: string; who: string | null; text: string; when: string };

export type Help = {
  /** "สถานี 3" */
  where: string;
  checks: readonly string[];
  lessons: MeLink[];
  activity: { title: string; minutes: number; steps: readonly string[] } | null;
  prompt: string;
};

export type HighHome = {
  team: string;
  goal: string | null;
  people: Person[];
  ship: { seed: number; stop: number; of: number; finished: boolean; danger: boolean };
  question: string;
  week: Week;
  /** The latest note: the loop's four lines, or a review of one answer. Null when there is none, or the week shows it. */
  note: { kind: "talk"; note: Note } | { kind: "review"; station: number; question: string; text: string; when: string } | null;
  talk: Talk;
  /** What mentors said got better, newest first. */
  better: { key: string; where: string; text: string }[];
  /** The loop's own team, for its components that take one (how solid its blocks are). Null on today's tables. */
  loop: LoopTeam | null;
  lately: Lately[];
  help: Help | null;
};

// ── A mentor ─────────────────────────────────────────────────────────────────

export type MentorRow = { key: string; team: string; where: string; detail: string | null; when: string | null; href: string };

export type MentorHome = {
  /** False when the queue couldn't be read: an empty one must not read as "all done". */
  known: boolean;
  /** Work nobody has answered, longest wait first. */
  waiting: MentorRow[];
  /** Tonight's talks, by time. */
  tonight: MentorRow[];
  /** Teams parked in the black hole. */
  stuck: MentorRow[];
  session: string | null;
  discord: string | null;
  links: MeLink[];
};

// ── What anyone keeps ────────────────────────────────────────────────────────

export type Board = { href: string; title: string; when: string; thumbnail: string | null };

export type Project = {
  key: string;
  name: string;
  about: string;
  cover: string | null;
  /** The page anyone can open. Null while staff haven't put the project in the gallery. */
  gallery: string | null;
  prototype: string | null;
};

export type Certificate = {
  name: string;
  /** What is left before it can be opened; null when it is ready. */
  todo: string | null;
  href: string;
  image: string | null;
};

export type Things = { boards: Board[]; projects: Project[]; certificates: Certificate[] };
export const NO_THINGS: Things = { boards: [], projects: [], certificates: [] };
