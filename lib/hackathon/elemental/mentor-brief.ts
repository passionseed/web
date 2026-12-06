import { BOARD_COPY } from "@/lib/elemental/board/copy";
import type { EvidenceZone } from "@/lib/elemental/board/contract";

import { blockIsFilled, type EvidenceBlock, type TeamEvidence } from "./team-evidence";

/**
 * A team's board retold for the mentor it booked, as one page to read top to
 * bottom on a phone (/hackathon/mentor/team-board/<booking id>): how far the
 * team is, the two columns the board itself tells teams to bring to a mentor,
 * then the rest of the work in the order the week runs. Pure: built from the
 * redacted TeamEvidence, so it can show nothing that view would not.
 */

/** The columns the board tells teams to take to a mentor ("เอาช่องนี้ไปคุยกับเมนเทอร์"), in reading order. */
export const BRIEF_FOCUS: readonly EvidenceZone[] = ["problem", "idea"];

export type BriefLine = { label: string | null; value: string };

const BLANK = /^[\s.…"“”'-]*$/;
const LABELLED = /^([^:：\n]{1,60})[:：]\s*(.*)$/;

/**
 * A note as labelled lines. Board notes are written over a template of
 * "label: …" lines; a line the team left blank ("…") is dropped, so the
 * mentor reads only what was filled in.
 */
export function noteLines(text: string): BriefLine[] {
  const out: BriefLine[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const m = LABELLED.exec(line);
    // "https://..." is a link, not a label.
    if (m && !/^https?$/i.test(m[1].trim())) {
      if (!BLANK.test(m[2])) out.push({ label: m[1].trim(), value: m[2].trim() });
    } else if (!BLANK.test(line)) {
      out.push({ label: null, value: line });
    }
  }
  return out;
}

export type BriefStep = { zone: EvidenceZone; title: string; filled: boolean; count: number };

export type MentorBrief = {
  /** Every column in the order the week runs, with whether the team has written in it. */
  steps: BriefStep[];
  done: number;
  /** The first column still empty: where the team is now. null when all are filled. */
  next: BriefStep | null;
  /** The columns to talk about first. */
  focus: EvidenceBlock[];
  /** The other columns, in board order. */
  rest: EvidenceBlock[];
};

export function buildMentorBrief(team: Pick<TeamEvidence, "blocks" | "testerCount">): MentorBrief {
  const steps = team.blocks.map((b): BriefStep => {
    const testers = b.zone === "test" ? team.testerCount : 0;
    return { zone: b.zone, title: BOARD_COPY.columns[b.zone]?.title ?? b.zone, filled: blockIsFilled(b, team.testerCount), count: b.count + testers };
  });
  const byZone = new Map(team.blocks.map((b) => [b.zone, b]));
  return {
    steps,
    done: steps.filter((s) => s.filled).length,
    next: steps.find((s) => !s.filled) ?? null,
    focus: BRIEF_FOCUS.map((z) => byZone.get(z)).filter((b): b is EvidenceBlock => Boolean(b)),
    rest: team.blocks.filter((b) => !BRIEF_FOCUS.includes(b.zone)),
  };
}
