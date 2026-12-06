import { EVIDENCE_ZONES, NOTE_KIND_ZONE, plotLabel, type EvidenceZone } from "@/lib/elemental/board/contract";
import { noteTexts } from "@/lib/elemental/board/note-text";
import { readTeamBoard, type BoardNote } from "@/lib/elemental/board/read";
import { isElementKey, type ElementKey } from "@/lib/elemental/core/elements";

import { boardOpenHref } from "./boards-overview";
import { holdsContact, stripPersonLines } from "./note-redaction";
import { ownerTeamLabel, safeProgressText } from "./owner-feed";
import type { LinkRole } from "./owner-qa-link";

/**
 * One Elemental team's evidence, as mentors and problem owners read it
 * (Big, 2026-12-04): the team's board, one block per evidence column with the
 * notes inside, and its /tester entries. Read-only.
 *
 * The readers are adults outside the team and the students are mostly
 * minors, so this file is the redaction rule, in code. What leaves the server
 * is only what these types hold:
 *
 * 1. The team shows as its plot label ("water-03") and its public board name,
 *    or the "ทีมปริศนา XXXX" placeholder, under the owner feed's rule
 *    (owner-feed.ts ownerTeamLabel). Never the sign-up team name, the island
 *    project name, a school or a member.
 * 2. A note shows its text and when it was last edited, when the audience's
 *    policy shows text at all (EVIDENCE_POLICY), else only how many notes
 *    each column holds and how many tests the team logged. Never who wrote
 *    or edited it, no avatars, no element ids. Its lines about a person or
 *    quoting one are cut, and a note that seems to hold a contact is held
 *    back and only counted (note-redaction.ts, stricter than piiKind).
 * 3. Notes the bot wrote (customData.source: /tester, lesson, hand-in) are
 *    skipped: the /tester entries come from their table instead, "tried" and
 *    "changed" only (OWNER_FEED_TEXT_FIELDS), each checked again. A bot note's
 *    text pasted into a new sticky carries no source, but rule 2 cuts its
 *    "who" and quote lines like any note's.
 * 4. The real board's link only for mentors and staff, who can already open
 *    every team board. Owners never get it.
 * 5. Starter and "+ เพิ่ม" notes nobody has typed on are not the team's
 *    evidence: readTeamBoard leaves them out (isUnwritten), so a column
 *    holding only them reads as empty. Written starters (the prototype, the
 *    before → after) show like any note.
 *
 * Columns come from the board contract (EVIDENCE_ZONES), never a local list,
 * so this follows the board when its columns change.
 */

/**
 * Roles on an org's signed page (/hackathon/elemental/qa) that see the teams
 * on the org's element: problem owners and judges (judges read the same
 * evidence the teams present on Fri 11 Dec). Q&A-only and Demo Day-only orgs
 * don't.
 */
export const EVIDENCE_LINK_ROLES: readonly LinkRole[] = ["owner", "judge"];

/** The element whose teams the org's page shows, or null when it shows none (wrong role, or no element to scope to). */
export function evidenceElementFor(page: { roles: readonly LinkRole[]; element: unknown }): ElementKey | null {
  if (!page.roles.some((r) => EVIDENCE_LINK_ROLES.includes(r))) return null;
  return isElementKey(page.element) ? page.element : null;
}

/**
 * What each audience may read. Owners and judges read on a no-login link;
 * mentors and staff sign in and can open every board anyway. `noteText:
 * false` shows per-column note counts and the number of tests, never what a
 * team wrote: Big chose that for owners and judges on 4 Dec ("counts only").
 */
export const EVIDENCE_POLICY = {
  owner: { boardLink: false, noteText: false },
  mentor: { boardLink: true, noteText: true },
  /** A web mentor (mentor login, no Discord role) reading one team that booked them: the notes, but no link, since they cannot open the real board. */
  booked_mentor: { boardLink: false, noteText: true },
} as const satisfies Record<string, { boardLink: boolean; noteText: boolean }>;
export type EvidenceAudience = keyof typeof EVIDENCE_POLICY;

/** Longest note text shown; longer notes are cut with an ellipsis. */
export const NOTE_MAX_CHARS = 400;
/** Notes shown per block, newest first. */
export const NOTES_PER_BLOCK = 12;
/** /tester entries shown per team, newest first. */
export const TESTERS_SHOWN = 10;

/** The column /tester entries land in. */
export const TESTER_ZONE: EvidenceZone = NOTE_KIND_ZONE.test;

export type EvidenceNote = { text: string; updated: number | null };

export type EvidenceBlock = {
  zone: EvidenceZone;
  /** Written notes in the column, shown or not. */
  count: number;
  /** Empty when the audience's policy shows no note text. */
  notes: EvidenceNote[];
  /** Notes with text beyond NOTES_PER_BLOCK. */
  more: number;
  /** Notes held back because they seem to hold a contact. */
  held: number;
  /** Newest edit of a shown or held note (ms), or null. */
  updated: number | null;
};

export type EvidenceTester = { at: string; tried: string | null; changed: string | null };

export type TeamEvidence = {
  /** "water-03": unique per edition, also the React key. */
  plot: string;
  element: ElementKey;
  label: string;
  /** False when the label is the "ทีมปริศนา" placeholder. */
  named: boolean;
  blocks: EvidenceBlock[];
  /** False when the audience's policy shows counts, not note text. */
  textShown: boolean;
  /** Blocks with at least one note (shown or held). */
  filled: number;
  testers: EvidenceTester[];
  /** All /tester entries staff haven't removed, including ones not shown. */
  testerCount: number;
  /** Newest note the team wrote or /tester entry (ms), or null. */
  lastEdited: number | null;
  /** The real board, for mentors and staff only. */
  boardHref: string | null;
};

export type TesterRowInput = { at: string; tried: string | null; changed: string | null };

export type TeamEvidenceInput = {
  team: { id: string; element: ElementKey; slot: number; hackathonTeamId: string | null };
  boardName: string | null;
  boardHidden: boolean;
  /** The team board's raw elements ([] when it has no board yet). */
  elements: readonly unknown[];
  testers: readonly TesterRowInput[];
  boardId: string | null;
  audience: EvidenceAudience;
  nowMs?: number;
};

/** Edit times from 2020 to 2100; anything else (a corrupt or hand-edited element) reads as unknown. */
const TIME_MIN = Date.UTC(2020, 0, 1);
const TIME_MAX = Date.UTC(2100, 0, 1);
export function safeTime(ms: number | null | undefined): number | null {
  return typeof ms === "number" && Number.isFinite(ms) && ms >= TIME_MIN && ms < TIME_MAX ? ms : null;
}

/** /tester text an outsider may read: the owner feed's check, then the board's stricter contact rule. */
function safeTesterText(text: string | null): string | null {
  const safe = safeProgressText(text);
  return safe && !holdsContact(safe) ? safe : null;
}

/** Collapses spaces, keeps single line breaks, strips control characters. */
function tidyNote(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The note as a reader may see it: its text without person lines, "held" when it seems to hold a contact, or null when empty. */
export function evidenceNoteText(raw: string): string | "held" | null {
  const clean = tidyNote(stripPersonLines(raw));
  if (!clean) return null;
  if (holdsContact(clean)) return "held";
  return clean.length > NOTE_MAX_CHARS ? `${clean.slice(0, NOTE_MAX_CHARS - 1).trimEnd()}…` : clean;
}

function newestFirst(a: { updated: number | null }, b: { updated: number | null }): number {
  return (b.updated ?? -1) - (a.updated ?? -1);
}

/** The later of the given times (ms), or null when there are none. */
function latest(times: readonly (number | null)[]): number | null {
  const known = times.filter((t): t is number => t !== null);
  return known.length > 0 ? Math.max(...known) : null;
}

/** True when the block holds any written note, shown or not. */
export function blockHasNotes(block: EvidenceBlock): boolean {
  return block.count > 0;
}

/** True when the column has evidence: a note, or for the test column a /tester entry. */
export function blockIsFilled(block: EvidenceBlock, testerCount: number): boolean {
  return blockHasNotes(block) || (block.zone === TESTER_ZONE && testerCount > 0);
}

function buildBlock(zone: EvidenceZone, notes: readonly BoardNote[], texts: ReadonlyMap<string, string>, noteText: boolean): EvidenceBlock {
  const shown: EvidenceNote[] = [];
  let count = 0;
  let held = 0;
  let updated: number | null = null;
  for (const note of notes) {
    if (note.source !== null) continue;
    const text = evidenceNoteText(texts.get(note.id) ?? "");
    if (text === null) continue;
    const at = safeTime(note.updated);
    count += 1;
    updated = latest([updated, at]);
    if (text === "held") held += 1;
    else shown.push({ text, updated: at });
  }
  if (!noteText) return { zone, count, notes: [], more: 0, held: 0, updated };
  shown.sort(newestFirst);
  return { zone, count, notes: shown.slice(0, NOTES_PER_BLOCK), more: Math.max(0, shown.length - NOTES_PER_BLOCK), held, updated };
}

/** `policy` defaults to the audience's; tests pass one to try the other answer. */
export function buildTeamEvidence(
  input: TeamEvidenceInput,
  policy: { boardLink: boolean; noteText: boolean } = EVIDENCE_POLICY[input.audience],
): TeamEvidence {
  const read = readTeamBoard(input.elements, undefined, input.nowMs);
  const studentNotes = EVIDENCE_ZONES.flatMap((zone) => read.zones[zone]).filter((n) => n.source === null);
  const texts = noteTexts(input.elements, studentNotes.map((n) => n.id));
  const blocks = EVIDENCE_ZONES.map((zone) => buildBlock(zone, read.zones[zone], texts, policy.noteText));

  const entries = input.testers.filter((e) => Number.isFinite(Date.parse(e.at))).sort((a, b) => b.at.localeCompare(a.at));
  const testers = (policy.noteText ? entries : [])
    .map((e) => ({ at: e.at, tried: safeTesterText(e.tried), changed: safeTesterText(e.changed) }))
    .filter((e) => e.tried || e.changed)
    .slice(0, TESTERS_SHOWN);

  const { label, named } = ownerTeamLabel({
    id: input.team.id,
    hackathonTeamId: input.team.hackathonTeamId,
    boardName: input.boardName,
    boardHidden: input.boardHidden,
  });

  return {
    plot: plotLabel(input.team.element, input.team.slot),
    element: input.team.element,
    label,
    named,
    blocks,
    textShown: policy.noteText,
    filled: blocks.filter((b) => blockIsFilled(b, entries.length)).length,
    testers,
    testerCount: entries.length,
    // The team's own edits and tests, not the frame the bot drew.
    lastEdited: latest([...blocks.map((b) => b.updated), entries.length > 0 ? safeTime(Date.parse(entries[0].at)) : null]),
    boardHref: policy.boardLink && input.boardId ? boardOpenHref(input.boardId, read.frame?.id ?? null) : null,
  };
}
