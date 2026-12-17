import type { EvidenceZone } from "@/lib/elemental/board/contract";
import { ELEMENT_KEYS, type ElementKey } from "@/lib/elemental/core/elements";

/**
 * Pure formatting, activity thresholds and filtering for the staff Elemental
 * team boards overview (/admin/hackathon/elemental/boards).
 */

export const BOARD_ACTIVE_MS = 6 * 60 * 60 * 1000;
export const BOARD_STALE_MS = 24 * 60 * 60 * 1000;

/**
 * Box state (E1.1 to E3.2 ticks) is not built yet. Keep the "Box late" filter
 * chip hidden until the evidence-loop work writes box state.
 */
export const HAS_BOX_STATE = false;

/** One emoji per element, so a staff row reads "💧 Rainmakers". */
export const ELEMENT_EMOJI: Readonly<Record<ElementKey, string>> = {
  water: "💧",
  earth: "🌍",
  air: "💨",
  fire: "🔥",
  aether: "✨",
};

/** The team's name, or its plot label when the name is blank or did not load. */
export function teamDisplayName(row: Pick<TeamBoardRow, "teamName" | "plot">): string {
  return row.teamName?.trim() || row.plot;
}

export type ActivityTone = "green" | "amber" | "red";

export type BoardFilter = "all" | "stuck" | ElementKey;

export interface TeamBoardRow {
  /** elemental_teams.id, used only as a React key and never shown. */
  teamId: string;
  element: ElementKey;
  slot: number;
  /** From plotLabel(element, slot) in lib/elemental/board/contract.ts. */
  plot: string;
  /** elemental_teams.project_name (what the team's Discord room shows), or null when blank or not loaded. Staff only. */
  teamName: string | null;
  boardId: string | null;
  frameId: string | null;
  /** Written notes per board column; test is at least the counted /tester entries. */
  columns: Record<EvidenceZone, number>;
  /** Counted /tester entries (not removed) from elemental_tester_entries. */
  countedTesters: number;
  /** The test column's prototype note is filled in. */
  prototypeWritten: boolean;
  /** The test column's before → after note (E3.1) is filled in. */
  changeWritten: boolean;
  /** Arrows between two problem-map notes. */
  mapArrows: number;
  /** Max `updated` (ms) over live elements inside the team frame, or null. */
  lastEdited: number | null;
  /** Distinct `customData.updatedBy` values in the last 24h. */
  editorsLast24h: number;
}

export interface BoardActivity {
  tone: ActivityTone;
  label: string;
  stuck: boolean;
}

function formatAge(ageMs: number): string {
  if (ageMs < 60_000) return "just now";
  const mins = Math.floor(ageMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(ageMs / (60 * 60 * 1000));
  if (hours < 48) return `${hours}h ago`;
  const days = Math.floor(ageMs / BOARD_STALE_MS);
  return `${days}d ago`;
}

/**
 * Board activity status:
 * - green: edited under 6h ago
 * - amber: edited 6h to 24h ago
 * - red: edited 24h+ ago, or no edits yet
 */
export function activityFor(lastEdited: number | null, nowMs: number): BoardActivity {
  if (lastEdited === null) {
    return { tone: "red", label: "No edits yet", stuck: true };
  }
  const ageMs = Math.max(0, nowMs - lastEdited);
  const label = formatAge(ageMs);
  if (ageMs < BOARD_ACTIVE_MS) {
    return { tone: "green", label, stuck: false };
  }
  if (ageMs < BOARD_STALE_MS) {
    return { tone: "amber", label, stuck: false };
  }
  return { tone: "red", label, stuck: true };
}

export function isStuckBoard(lastEdited: number | null, nowMs: number): boolean {
  return activityFor(lastEdited, nowMs).stuck;
}

export function testColumnSummary(row: Pick<TeamBoardRow, "prototypeWritten" | "changeWritten">): string {
  return `prototype: ${row.prototypeWritten ? "yes" : "not yet"} · before → after: ${row.changeWritten ? "yes" : "not yet"}`;
}

export function boardOpenHref(boardId: string | null, frameId: string | null): string | null {
  if (!boardId) return null;
  return frameId ? `/whiteboard/${boardId}?focus=${encodeURIComponent(frameId)}` : `/whiteboard/${boardId}`;
}

export function filterTeamBoards(rows: readonly TeamBoardRow[], filter: BoardFilter, nowMs: number): TeamBoardRow[] {
  if (filter === "all") return [...rows];
  if (filter === "stuck") return rows.filter((r) => isStuckBoard(r.lastEdited, nowMs));
  return rows.filter((r) => r.element === filter);
}

export interface BoardFilterCounts {
  all: number;
  stuck: number;
  byElement: Record<ElementKey, number>;
}

export function filterCounts(rows: readonly TeamBoardRow[], nowMs: number): BoardFilterCounts {
  const byElement = Object.fromEntries(ELEMENT_KEYS.map((el) => [el, 0])) as Record<ElementKey, number>;
  let stuck = 0;
  for (const row of rows) {
    byElement[row.element] += 1;
    if (isStuckBoard(row.lastEdited, nowMs)) stuck += 1;
  }
  return { all: rows.length, stuck, byElement };
}
