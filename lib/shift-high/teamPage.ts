/** Pure helpers for how the team page shows a team (PS-343). No database, no React. */

import { answerTarget, latestAnswer, type Submission, type Team } from "./teams";

/** First name only: students are minors (as on /shift-high/u/[id]). */
export function firstName(name: string | undefined): string {
  return name?.trim().split(/\s+/)[0] || "สมาชิก";
}

/** The letter for a member without a picture. Thai vowels written before their consonant are skipped: เอ is อ. */
export function initialOf(name: string): string {
  const text = name.trim().replace(/^[\u0E40-\u0E44]+/, "");
  return [...text][0]?.toUpperCase() ?? "";
}

export type TeamNow = {
  /** "alone" is a new team with one person and nothing sent: inviting comes before the board. */
  state: "alone" | "working" | "waiting" | "returned";
  /** The station the team works on now: one ahead of the ship while an answer waits for a mentor. */
  target: number;
  /** The mentor's newest note for the ship's station, when that answer was sent back. */
  sentBack: Submission | null;
};

/** The one thing the team should do now, from its people and its answers. */
export function teamNow(team: Pick<Team, "station">, memberCount: number, answers: readonly Submission[]): TeamNow {
  const here = latestAnswer(answers.filter((a) => a.station === team.station));
  const { target } = answerTarget({ station: team.station, current: here });
  if (here?.status === "returned") return { state: "returned", target, sentBack: here };
  if (here?.status === "pending") return { state: "waiting", target, sentBack: null };
  return { state: memberCount <= 1 && answers.length === 0 ? "alone" : "working", target, sentBack: null };
}
