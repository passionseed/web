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
 * Inside the frame, one locked rectangle per section, tagged
 * customData.zone = EvidenceZone (and customData.zoneLabel on its title text),
 * and one header text tagged customData.elementalHeader = true.
 *
 * Zones reuse SHIFT card kinds where one fits (target, interview, problem,
 * idea, test, pivot), so the board's own +เพิ่ม, note versions and
 * `pnpm whiteboard:read` work on them unchanged. pain, pitch and mentor are
 * Elemental-only zones: plain stickies dropped in them count by position.
 *
 * A note belongs to the zone its centre sits in. A bot note also carries
 * customData.card (its kind) and customData.source.
 *
 * The opportunity map: arrows (Excalidraw arrows with startBinding and
 * endBinding) from interview notes to pain notes, and from feature notes (idea
 * zone) to pain notes. A feature with an arrow to a pain counts as a
 * painkiller; one without is a vitamin.
 */

export const EVIDENCE_BOXES = ["E1.1", "E1.2", "E1.3", "E2.1", "E2.2", "E3.1", "E3.2"] as const;
export type EvidenceBox = (typeof EVIDENCE_BOXES)[number];

export const EVIDENCE_ZONES = ["target", "interview", "pain", "problem", "idea", "test", "pivot", "pitch", "mentor"] as const;
export type EvidenceZone = (typeof EVIDENCE_ZONES)[number];

/** Which box each zone is evidence for (pain feeds E1.2 and E2.1; mentor feeds none directly). */
export const ZONE_BOX: Record<EvidenceZone, EvidenceBox | null> = {
  target: "E1.1",
  interview: "E1.2",
  pain: "E1.2",
  problem: "E1.3",
  idea: "E2.1",
  test: "E2.2",
  pivot: "E3.1",
  pitch: "E3.2",
  mentor: null,
};

/**
 * Where a bot note of each kind lands. Today only 'test' exists (/tester);
 * 'interview', 'mentor' and 'pitch' come with the report page's kind column
 * (docs/designs/elemental-evidence-loop.md, item 1). SQL picks the zone by
 * customData.zone = kind, so a kind's zone key must equal the kind.
 */
export const BOARD_NOTE_KINDS = ["test", "interview", "mentor", "pitch"] as const;
export type BoardNoteKind = (typeof BOARD_NOTE_KINDS)[number];
export const NOTE_KIND_ZONE: Record<BoardNoteKind, EvidenceZone> = {
  test: "test",
  interview: "interview",
  mentor: "mentor",
  pitch: "pitch",
};

export const FRAME_TAG = { team: "elementalTeam", label: "elementalLabel", header: "elementalHeader" } as const;

/** A team's plot label: element and two-digit slot, like "water-03". */
export const plotLabel = (element: string, slot: number): string => `${element}-${String(slot).padStart(2, "0")}`;
