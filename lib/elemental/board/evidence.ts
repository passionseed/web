import { EVIDENCE_ZONES, NOTE_KIND_ZONE, type EvidenceZone } from "./contract";
import { noteTexts } from "./note-text";
import { readTeamBoard, type BoardNote, type TeamBoardRead } from "./read";

/**
 * The board evidence rule: when a column of an Elemental team board counts as
 * filled (founder decision 2026-12-06: the island grows with the evidence on
 * a team's board, not with how much it was edited).
 *
 * A column is filled when it holds at least one written note: not a starter
 * or "+ เพิ่ม" note still reading as its template (readTeamBoard leaves those
 * out), not a note the bot wrote (customData.source: /tester, lesson,
 * hand-in), and not a note left empty once its lines about a person or a
 * quote are cut. The test column also counts once the team has logged a
 * /tester entry.
 *
 * One rule, two readers: the web's team evidence view
 * (lib/hackathon/elemental/team-evidence.ts, buildTeamEvidence's `filled`)
 * and the bot's evidence sync (bot/src/elemental/evidenceSync.ts), which
 * writes elemental_teams.evidence_boxes for the island's tree stage.
 *
 * Bot-safe: imports only ./contract, ./note-text and ./read (the bot image
 * ships lib/elemental, not lib/hackathon). Returns counts and a bitmask,
 * never note text.
 */

/** The column /tester entries land in. */
export const TESTER_ZONE: EvidenceZone = NOTE_KIND_ZONE.test;

/** Line starts that describe a person or quote one. */
export const PERSON_LINE_LABELS = ["คนที่คุย", "คนที่ลอง", "คนที่ดู", "ใครลอง", "เขาพูดว่า"] as const;
/** A line that is only a quotation: the /tester note's quote line before the board's labels. */
const QUOTE_LINE = /^["“”'‘’«]/;

/** The text without its lines about a person or quoting one. */
export function stripPersonLines(text: string): string {
  return text
    .split(/\r\n?|\n/)
    .filter((line) => {
      const start = line.trim();
      return !QUOTE_LINE.test(start) && !PERSON_LINE_LABELS.some((label) => start.startsWith(label));
    })
    .join("\n");
}

/** Collapses spaces, keeps single line breaks, strips control characters. */
export function tidyNote(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** What is left of a note's text once person lines are cut and spaces tidied; "" means it says nothing yet. */
export function evidenceWords(raw: string): string {
  return tidyNote(stripPersonLines(raw));
}

/** True when this note counts as the team's evidence: the team wrote it (not the bot) and it says something. */
export function isEvidenceNote(note: Pick<BoardNote, "source">, text: string | undefined): boolean {
  return note.source === null && evidenceWords(text ?? "") !== "";
}

/** True when a column has evidence: a counted note, or for the test column a /tester entry. */
export function zoneIsFilled(zone: EvidenceZone, notes: number, testerCount: number): boolean {
  return notes > 0 || (zone === TESTER_ZONE && testerCount > 0);
}

/** A board read with the text of the team's own notes, for counting (and, on the web, redacting). */
export interface BoardEvidenceRead {
  read: TeamBoardRead;
  /** Text by note id, for the notes the team wrote (bot notes left out). */
  texts: Map<string, string>;
}

export function readBoardEvidence(elements: readonly unknown[] | null | undefined, nowMs?: number): BoardEvidenceRead {
  const read = readTeamBoard(elements, undefined, nowMs);
  const studentNotes = EVIDENCE_ZONES.flatMap((zone) => read.zones[zone]).filter((n) => n.source === null);
  return { read, texts: noteTexts(elements, studentNotes.map((n) => n.id)) };
}

/** Counted notes per column. */
export function evidenceNoteCounts(board: BoardEvidenceRead): Record<EvidenceZone, number> {
  return Object.fromEntries(
    EVIDENCE_ZONES.map((zone) => [zone, board.read.zones[zone].filter((n) => isEvidenceNote(n, board.texts.get(n.id))).length]),
  ) as Record<EvidenceZone, number>;
}

/** Every column filled: bits 0..6 set. */
export const ALL_BOXES = (1 << EVIDENCE_ZONES.length) - 1;

/** The bit of a column in the evidence bitmask (bit i = EVIDENCE_ZONES[i]). */
export function zoneBit(zone: EvidenceZone): number {
  return 1 << EVIDENCE_ZONES.indexOf(zone);
}

/**
 * The team's evidence as a bitmask, bit i set when EVIDENCE_ZONES[i] is
 * filled: what elemental_teams.evidence_boxes holds. `testerCount` is the
 * team's /tester entries staff have not removed.
 */
export function evidenceBoxes(elements: readonly unknown[] | null | undefined, testerCount: number, nowMs?: number): number {
  const counts = evidenceNoteCounts(readBoardEvidence(elements, nowMs));
  let boxes = 0;
  for (const zone of EVIDENCE_ZONES) if (zoneIsFilled(zone, counts[zone], testerCount)) boxes |= zoneBit(zone);
  return boxes;
}

/** A stored bitmask read safely: a whole number 0..ALL_BOXES, anything else 0. */
export function cleanBoxes(value: unknown): number {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= ALL_BOXES ? n : 0;
}

/** How many columns a bitmask fills, 0..7: the island's tree stage. */
export function boxesFilled(boxes: unknown): number {
  let n = cleanBoxes(boxes);
  let count = 0;
  while (n) {
    count += n & 1;
    n >>= 1;
  }
  return count;
}

/** The columns a bitmask fills, in board order. */
export function filledZones(boxes: unknown): EvidenceZone[] {
  const n = cleanBoxes(boxes);
  return EVIDENCE_ZONES.filter((zone) => (n & zoneBit(zone)) !== 0);
}
