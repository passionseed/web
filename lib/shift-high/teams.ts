import type { CoachTeam } from "./coachPrompt";

/**
 * Pure helpers for SHIFT High teams and their station answers (PS-343). No database, no React.
 * Tables: supabase/migrations/20261221120000_shift_high_teams.sql.
 */

export const TEAM_NAME_MAX = 60;
export const PROJECT_MAX = 200;
export const DANGER_NOTE_MAX = 300;
export const REVIEW_NOTE_MAX = 1000;
/** A team is a few people; the cap only stops a leaked invite link from filling it. */
export const MAX_MEMBERS = 8;
/** The most elements one answer may hold, and its largest size as JSON. */
export const ANSWER_MAX_ELEMENTS = 500;
const ANSWER_MAX_BYTES = 1_500_000;
export const LAST_STATION = 12;

export type SubmissionStatus = "pending" | "approved" | "returned" | "withdrawn";

export type Team = {
  id: string;
  name: string;
  project: string | null;
  whiteboardId: string | null;
  station: number;
  /** When the team parked its ship in the black hole, or null. */
  dangerSince: string | null;
  dangerNote: string | null;
  inviteToken: string;
  createdAt: string;
};

export type Submission = {
  id: string;
  teamId: string;
  station: number;
  whiteboardId: string | null;
  submittedBy: string | null;
  submittedAt: string;
  status: SubmissionStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  note: string | null;
};

/** One line of text, spaces folded, trimmed; null when empty or longer than `max`. */
export function cleanLine(raw: unknown, max: number): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text || text.length > max) return null;
  return text;
}

/** Like cleanLine, but keeps line breaks (a mentor's note may have a few lines). */
export function cleanNote(raw: unknown, max: number): string | null {
  if (typeof raw !== "string") return null;
  const text = raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!text || text.length > max) return null;
  return text;
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** The board id in a pasted whiteboard link (passionseed.org/whiteboard/<id>), or a bare id. */
export function boardIdFrom(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  const inPath = text.match(new RegExp(`/whiteboard/(${UUID.source})`, "i"));
  if (inPath) return inPath[1].toLowerCase();
  const bare = text.match(new RegExp(`^${UUID.source}$`, "i"));
  return bare ? bare[0].toLowerCase() : null;
}

export const isInviteToken = (raw: unknown): raw is string => typeof raw === "string" && /^[0-9a-f]{32}$/.test(raw);

/** "4 ม.ค. 10:30" in Bangkok time, for answers and black-hole notes. */
export function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
}

export function isValidStation(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= LAST_STATION;
}

// ── Lasso ────────────────────────────────────────────────────────────────────

export type Point = { x: number; y: number };

/** The parts of an Excalidraw element the lasso reads. */
export type LassoElement = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isDeleted?: boolean;
  containerId?: string | null;
  frameId?: string | null;
  groupIds?: readonly string[];
  boundElements?: readonly { id: string; type: string }[] | null;
  /** Lines, arrows and strokes: points relative to x, y. */
  points?: readonly (readonly [number, number])[];
  customData?: Record<string, unknown>;
};

/** Ray casting: is the point inside the closed polygon? */
export function insidePolygon(p: Point, polygon: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** The middle of an element's box. Lines and strokes use their points' box, since width and height may be 0. */
export function centerOf(el: LassoElement): Point {
  if (el.points && el.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [px, py] of el.points) {
      minX = Math.min(minX, px);
      minY = Math.min(minY, py);
      maxX = Math.max(maxX, px);
      maxY = Math.max(maxY, py);
    }
    return { x: el.x + (minX + maxX) / 2, y: el.y + (minY + maxY) / 2 };
  }
  return { x: el.x + el.width / 2, y: el.y + el.height / 2 };
}

/**
 * The ids a lasso loop catches: every live element whose middle is inside the loop, then
 * whatever must go with them so the answer reads the same: a note's words, the note a word
 * belongs to, everything in a caught frame, and the rest of a caught group.
 */
export function lassoPick(elements: readonly LassoElement[], loop: readonly Point[]): Set<string> {
  const picked = new Set<string>();
  if (loop.length < 3) return picked;
  const live = elements.filter((el) => !el.isDeleted);
  for (const el of live) if (insidePolygon(centerOf(el), loop)) picked.add(el.id);
  return withCompanions(live, picked);
}

/** Adds what belongs with the picked elements: bound text, containers, frame contents and whole groups. */
export function withCompanions(elements: readonly LassoElement[], ids: Iterable<string>): Set<string> {
  const picked = new Set(ids);
  const live = elements.filter((el) => !el.isDeleted);
  const byId = new Map(live.map((el) => [el.id, el]));
  const groups = new Set<string>();
  for (const id of picked) for (const g of byId.get(id)?.groupIds ?? []) groups.add(g);
  for (const el of live) {
    if (picked.has(el.id)) continue;
    const inFrame = el.frameId && picked.has(el.frameId);
    const inGroup = (el.groupIds ?? []).some((g) => groups.has(g));
    if (inFrame || inGroup) picked.add(el.id);
  }
  // Words and the shapes they sit in travel together, both ways.
  for (const el of live) {
    if (el.containerId && picked.has(el.containerId)) picked.add(el.id);
    if (el.containerId && picked.has(el.id)) picked.add(el.containerId);
  }
  return new Set([...picked].filter((id) => byId.has(id)));
}

// ── Answer snapshot ──────────────────────────────────────────────────────────

/**
 * Checks an answer sent from the browser: a list of Excalidraw elements, each with an id and
 * a type, none deleted, within the size limits. Returns the list, or an error to show.
 */
export function checkAnswer(raw: unknown): { ok: true; elements: Record<string, unknown>[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, error: "เลือกคำตอบก่อนส่ง" };
  if (raw.length > ANSWER_MAX_ELEMENTS) return { ok: false, error: `คำตอบใหญ่เกินไป เลือกได้ไม่เกิน ${ANSWER_MAX_ELEMENTS} ชิ้น` };
  const elements: Record<string, unknown>[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { ok: false, error: "คำตอบอ่านไม่ได้" };
    const el = item as Record<string, unknown>;
    if (typeof el.id !== "string" || typeof el.type !== "string") return { ok: false, error: "คำตอบอ่านไม่ได้" };
    if (el.isDeleted) continue;
    elements.push(el);
  }
  if (elements.length === 0) return { ok: false, error: "เลือกคำตอบก่อนส่ง" };
  if (JSON.stringify(elements).length > ANSWER_MAX_BYTES) return { ok: false, error: "คำตอบใหญ่เกินไป ลองเลือกให้น้อยลง" };
  return { ok: true, elements };
}

/** The image file ids an answer shows, so its pictures can be served to the mentors who review it. */
export function answerFileIds(elements: readonly unknown[]): string[] {
  const ids = new Set<string>();
  for (const el of elements) {
    const fileId = (el as { type?: unknown; fileId?: unknown } | null)?.fileId;
    if ((el as { type?: unknown }).type === "image" && typeof fileId === "string") ids.add(fileId);
  }
  return [...ids];
}

/** The words in an answer, top to bottom, for the queue's summary line and screen readers. */
export function answerText(elements: readonly unknown[], max = 280): string {
  const texts = elements
    .map((el) => el as { type?: unknown; text?: unknown; y?: unknown; x?: unknown })
    .filter((el) => el.type === "text" && typeof el.text === "string" && el.text.trim())
    .sort((a, b) => Number(a.y) - Number(b.y) || Number(a.x) - Number(b.x))
    .map((el) => (el.text as string).replace(/\s+/g, " ").trim());
  const joined = texts.join(" · ");
  return joined.length > max ? `${joined.slice(0, max - 1)}…` : joined;
}

// ── What the team sees ───────────────────────────────────────────────────────

/** The newest answer that still says something to the team (a withdrawn one says nothing). */
export function latestAnswer<T extends Pick<Submission, "status" | "submittedAt">>(submissions: readonly T[]): T | null {
  return (
    [...submissions]
      .filter((s) => s.status !== "withdrawn")
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0] ?? null
  );
}

/** Whether the team has answered every station and had the last one approved. */
export function finished(team: Pick<Team, "station">, latest: Pick<Submission, "status" | "station"> | null): boolean {
  return team.station === LAST_STATION && latest?.status === "approved" && latest.station === LAST_STATION;
}

/** What the map needs about the viewer's team. */
export type MapTeam = {
  name: string;
  station: number;
  /** Parked in the black hole (หลุมดำ): stuck or pivoting. */
  danger: boolean;
  boardId: string | null;
  /** The team's rocket design (lib/shift-high/rocket.ts). */
  shipSeed: number;
  /** The viewer's own team only: what the ถาม AI prompt may say about it. */
  coach?: CoachTeam | null;
};

export function mapTeamOf(team: Pick<Team, "name" | "station" | "dangerSince" | "whiteboardId"> | null, shipSeed = 0): MapTeam | null {
  return team ? { name: team.name, station: team.station, danger: Boolean(team.dangerSince), boardId: team.whiteboardId, shipSeed } : null;
}

/**
 * Which station a team works on from its board (Big, 21 Dec: "can keep working on the next one when
 * submitted and i havent graded"). Normally its ship's station. While that station's answer waits for
 * a mentor, the next one, one station ahead at most. An answer sent back always comes first.
 */
export function answerTarget(input: {
  station: number;
  current: Pick<Submission, "status"> | null;
}): { target: number; ahead: boolean } {
  const waiting = input.current?.status === "pending";
  const ahead = waiting && input.station < LAST_STATION;
  return { target: ahead ? input.station + 1 : input.station, ahead };
}
