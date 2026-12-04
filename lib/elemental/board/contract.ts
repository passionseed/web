/**
 * The Elemental team board contract: what a team's private board holds and how
 * the elements are tagged, so the bot (writes notes), the frame builder
 * (lib/elemental/board/frame.ts) and the staff page (/admin/hackathon/elemental/boards)
 * read the same board the same way.
 *
 * Bot-safe: no imports from lib/whiteboard (the bot image does not ship zod).
 *
 * One board per team (elemental_boards.team_id), link access off. On it, one
 * frame tagged customData.project (so the SHIFT canvas tools and the canvas
 * link checks treat it as a project canvas) plus:
 *   customData.elementalTeam  the team id
 *   customData.elementalLabel the team's plot label, like "water-03" (never a name or school)
 * Inside the frame, six columns read left to right. Each column is one locked
 * rectangle tagged customData.zone = EvidenceZone, with:
 *   customData.title      the column's title (the + เพิ่ม button's label)
 *   customData.minHeight  the height the column never shrinks below (canvas-fit)
 *   customData.note       { text, color }: the note "+ เพิ่ม" adds there
 * Starter notes come with the board: a rectangle and its bound text, tagged
 * customData.template (the text they start with) and customData.elementalStarter
 * (which starter it is). A note whose text still equals its template is
 * unwritten and counts for nothing. "+ เพิ่ม" notes carry the template too.
 *
 * Columns reuse SHIFT card kinds where one fits (target, interview, problem,
 * idea, test), so note versions and `pnpm whiteboard:read` work on them
 * unchanged. pitch is Elemental-only: its notes are plain stickies that count
 * by position. A note belongs to the column its centre sits in. A bot note
 * also carries customData.card (its kind) and customData.source.
 */

export const EVIDENCE_BOXES = ["E1.1", "E1.2", "E1.3", "E2.1", "E2.2", "E3.1", "E3.2"] as const;
export type EvidenceBox = (typeof EVIDENCE_BOXES)[number];

/** The sections, left to right: the problem map, then the six columns. */
export const EVIDENCE_ZONES = ["map", "target", "interview", "problem", "idea", "test", "pitch"] as const;
export type EvidenceZone = (typeof EVIDENCE_ZONES)[number];

/** Which box each column is evidence for. The test column also holds E3.1: its before → after starter. */
export const ZONE_BOX: Record<EvidenceZone, EvidenceBox> = {
  // The team's first guess at the problem, before interviews; the problem column is the one after them.
  map: "E1.3",
  target: "E1.1",
  interview: "E1.2",
  problem: "E1.3",
  idea: "E2.1",
  test: "E2.2",
  pitch: "E3.2",
};

/** The starter notes a board comes with, beyond one per column's own template. */
export const STARTER_KINDS = ["prototype", "change", "core", "cause", "effect", "others"] as const;
export type StarterKind = EvidenceZone | (typeof STARTER_KINDS)[number];

/**
 * Where a bot note of each kind lands. Today only 'test' exists (/tester);
 * 'interview' and 'pitch' come with the report page's kind column
 * (docs/designs/elemental-evidence-loop.md, item 1). SQL picks the zone by
 * customData.zone = kind, so a kind's zone key must equal the kind.
 */
export const BOARD_NOTE_KINDS = ["test", "interview", "pitch"] as const;
export type BoardNoteKind = (typeof BOARD_NOTE_KINDS)[number];
export const NOTE_KIND_ZONE: Record<BoardNoteKind, EvidenceZone> = {
  test: "test",
  interview: "interview",
  pitch: "pitch",
};

export const FRAME_TAG = { team: "elementalTeam", label: "elementalLabel", header: "elementalHeader" } as const;

/** A team's plot label: element and two-digit slot, like "water-03". */
export const plotLabel = (element: string, slot: number): string => `${element}-${String(slot).padStart(2, "0")}`;

const squash = (s: string) => s.replace(/\s+/g, "");

/** Whether a note's text is still the template it started with (or empty): nothing written yet. */
export const isUnwritten = (text: string | null | undefined, template: unknown): boolean => {
  const written = squash(text ?? "");
  return !written || (typeof template === "string" && written === squash(template));
};
