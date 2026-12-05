import { EVIDENCE_ZONES, type EvidenceZone, FRAME_TAG } from "./contract";
import { buildTeamFrame } from "./frame";

/**
 * The layout of an Elemental team board is fixed: the frame builder
 * (frame.ts) draws it, and nothing a student does may change it. This module
 * is the one rule the save route (server), the board in the browser
 * (components/whiteboard/shift/keepLayout.ts) and the repair script
 * (scripts/elemental/board-layout-repair.ts) all apply, so they agree on
 * every element and never undo each other:
 *
 * - Layout pieces (columns, their titles and lines, the plot label, the flow
 *   line, the parked-ideas bar) are kept where the builder puts them relative
 *   to the frame, locked, ungrouped, with the builder's text. Deleted or
 *   missing ones come back. Columns and the frame may only grow taller (canvas
 *   fit grows them with their notes). The frame itself may move: everything is
 *   measured from it.
 * - The starter notes keep their starter tags. A copy of a starter (duplicate,
 *   paste, paste from another board) loses `elementalStarter` and becomes a
 *   plain note of its column.
 * - A copy of a layout piece (pasted from this or another board) is removed.
 * - Every note inside the frame carries its section in customData.section:
 *   the column under its centre, by the builder's columns (not the live ones,
 *   which a broken board may lack), else the nearest column.
 *
 * Pure: callers bump versions and apply the result.
 */

export type BoardEl = {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  version?: number;
  isDeleted?: boolean;
  locked?: boolean;
  angle?: number;
  frameId?: string | null;
  containerId?: string | null;
  groupIds?: readonly string[];
  text?: string;
  originalText?: string;
  customData?: Record<string, unknown> | null;
  [key: string]: unknown;
};

export const SECTION_KEY = "section";
const LAYOUT_KEYS = ["zone", "zoneLabel", FRAME_TAG.header, "canvasHint", "elementalDivider"] as const;
const STARTER_KEYS = ["template", "elementalStarter", "card"] as const;
const WHO_KEYS = new Set(["createdBy", "updatedBy", "originalBy"]);
const NOTE_TYPES = new Set(["rectangle", "ellipse", "diamond", "text", "image"]);
const TEAM_FRAME_ID = /^elemental-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Sub-pixel drift (floats through JSON and Excalidraw) is not a change. */
const EPS = 0.5;

export const isTeamFrame = (el: BoardEl | undefined): el is BoardEl =>
  Boolean(el && el.type === "frame" && TEAM_FRAME_ID.test(el.id) && typeof el.customData?.[FRAME_TAG.team] === "string");

/** The team frame ids an element can belong to: its own id or frame id, by the builder's naming. */
export function teamFrameIdsIn(elements: readonly { id?: unknown; frameId?: unknown }[]): string[] {
  const out = new Set<string>();
  for (const el of elements) {
    for (const v of [el.id, el.frameId]) {
      if (typeof v !== "string") continue;
      const id = v.slice(0, "elemental-".length + 36);
      if (TEAM_FRAME_ID.test(id)) out.add(id);
    }
  }
  return [...out];
}

export const hasLayoutKey = (el: { customData?: Record<string, unknown> | null }) =>
  LAYOUT_KEYS.some((key) => Boolean(el.customData?.[key]));

export type Canonical = {
  frame: BoardEl;
  /** Layout pieces by id, placed for the frame where it is now. */
  layout: Map<string, BoardEl>;
  /** Starter notes' tags by note id. */
  starters: Map<string, Record<string, unknown>>;
  /** The builder's columns, placed for the frame where it is now. */
  columns: { zone: EvidenceZone; x: number; y: number; width: number; height: number }[];
};

/**
 * Where the layout is now, as an offset from where the builder draws it: the
 * offset most live columns agree on (a frame resized from its left or top edge
 * moves without its columns, so the columns are the better anchor), else the
 * frame's own.
 */
function layoutOffset(built: readonly BoardEl[], builtFrame: BoardEl, frame: BoardEl, elements: readonly BoardEl[]): { dx: number; dy: number } {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const votes = new Map<string, { dx: number; dy: number; n: number }>();
  for (const el of built) {
    if (el.type !== "rectangle" || typeof el.customData?.zone !== "string") continue;
    const now = byId.get(el.id);
    if (!now || now.isDeleted || typeof now.x !== "number" || typeof now.y !== "number") continue;
    const dx = now.x - el.x;
    const dy = now.y - el.y;
    const key = `${Math.round(dx)},${Math.round(dy)}`;
    const vote = votes.get(key) ?? { dx, dy, n: 0 };
    vote.n += 1;
    votes.set(key, vote);
  }
  let best: { dx: number; dy: number; n: number } | null = null;
  for (const v of votes.values()) if (!best || v.n > best.n) best = v;
  return best ? { dx: best.dx, dy: best.dy } : { dx: frame.x - builtFrame.x, dy: frame.y - builtFrame.y };
}

/** What the builder draws for this team frame, placed where its layout is now (layoutOffset). */
export function canonicalFor(frame: BoardEl, elements: readonly BoardEl[] = []): Canonical | null {
  if (!isTeamFrame(frame)) return null;
  const cd = frame.customData ?? {};
  const teamId = String(cd[FRAME_TAG.team]);
  const label = typeof cd[FRAME_TAG.label] === "string" ? String(cd[FRAME_TAG.label]) : "";
  const ownerId = typeof cd.owner === "string" ? cd.owner : typeof cd.createdBy === "string" ? cd.createdBy : "";
  const built = buildTeamFrame({ teamId, label, ownerId, now: 0 }) as unknown as BoardEl[];
  const builtFrame = built.find((el) => el.type === "frame");
  if (!builtFrame || builtFrame.id !== frame.id) return null;
  const { dx, dy } = layoutOffset(built, builtFrame, frame, elements);
  const layout = new Map<string, BoardEl>();
  const starters = new Map<string, Record<string, unknown>>();
  const columns: Canonical["columns"] = [];
  for (const el of built) {
    if (el.type === "frame") {
      layout.set(el.id, { ...el, x: el.x + dx, y: el.y + dy });
      continue;
    }
    if (hasLayoutKey(el)) {
      const placed = { ...el, x: el.x + dx, y: el.y + dy };
      layout.set(el.id, placed);
      const zone = el.customData?.zone;
      if (el.type === "rectangle" && typeof zone === "string" && (EVIDENCE_ZONES as readonly string[]).includes(zone)) {
        columns.push({ zone: zone as EvidenceZone, x: placed.x, y: placed.y, width: placed.width, height: placed.height });
      }
    } else if (el.type === "rectangle" && el.customData?.elementalStarter) {
      starters.set(el.id, Object.fromEntries(STARTER_KEYS.filter((k) => k in el.customData!).map((k) => [k, el.customData![k]])));
    }
  }
  return { frame, layout, starters, columns };
}

const near = (a: unknown, b: unknown) => typeof a === "number" && typeof b === "number" && Math.abs(a - b) < EPS;
const sameList = (a: readonly string[] | undefined, b: readonly string[]) => (a ?? []).length === b.length && b.every((v, i) => a![i] === v);

/** The layout piece as it must be, from what is there now (or nothing), or null when it is already right. */
function fixPiece(current: BoardEl | undefined, canon: BoardEl, frameId: string): BoardEl | null {
  const isFrame = canon.type === "frame";
  const keepCd = Object.fromEntries(Object.entries(canon.customData ?? {}).filter(([k]) => !WHO_KEYS.has(k)));
  const want: Partial<BoardEl> = isFrame
    ? { isDeleted: false, x: canon.x, y: canon.y, width: canon.width, height: Math.max(current?.height ?? 0, canon.height), angle: 0, groupIds: [] }
    : {
        isDeleted: false,
        locked: true,
        angle: 0,
        groupIds: [],
        frameId,
        x: canon.x,
        y: canon.y,
        // Text is measured by Excalidraw when its font loads, so its size and wrapping are Excalidraw's; its words are ours.
        ...(canon.type === "text"
          ? { originalText: canon.originalText }
          : {
              width: canon.width,
              // Columns grow with their notes (canvas fit); nothing else changes height.
              height: canon.customData?.zone ? Math.max(current?.height ?? 0, canon.height) : canon.height,
            }),
      };
  if (!current) return { ...canon, ...want, customData: { ...canon.customData } };
  const cd = current.customData ?? {};
  const cdOk = isFrame || Object.entries(keepCd).every(([k, v]) => JSON.stringify(cd[k]) === JSON.stringify(v));
  const ok =
    cdOk &&
    Object.entries(want).every(([k, v]) => {
      const now = current[k];
      if (typeof v === "number") return near(now, v);
      if (Array.isArray(v)) return sameList(now as string[] | undefined, v as string[]);
      if (k === "isDeleted") return Boolean(now) === v;
      return now === v;
    });
  if (ok) return null;
  const retext = canon.type === "text" && current.originalText !== canon.originalText ? { text: canon.text, width: canon.width, height: canon.height } : {};
  return { ...current, ...want, ...retext, customData: isFrame ? current.customData : { ...cd, ...keepCd } };
}

function centre(el: BoardEl) {
  return { x: el.x + el.width / 2, y: el.y + el.height / 2 };
}

/** The section a note at this place belongs to: the builder's column under its centre, else the nearest one. */
export function sectionAt(canon: Canonical, el: BoardEl): EvidenceZone | null {
  const c = centre(el);
  const f = canon.layout.get(canon.frame.id) ?? canon.frame;
  const inFrame = el.frameId === f.id || (!el.frameId && c.x >= f.x && c.x <= f.x + f.width && c.y >= f.y && c.y <= f.y + f.height);
  if (!inFrame) return null;
  let best: { zone: EvidenceZone; d: number } | null = null;
  for (const col of canon.columns) {
    const d = c.x < col.x ? col.x - c.x : c.x > col.x + col.width ? c.x - col.x - col.width : 0;
    if (!best || d < best.d) best = { zone: col.zone, d };
  }
  return best?.zone ?? null;
}

const isNote = (el: BoardEl) => NOTE_TYPES.has(el.type) && !el.containerId && !hasLayoutKey(el);

export type FixOptions = {
  /** Tag notes with their section (the server does; browsers leave it to the server). */
  sections?: boolean;
  /** Only tag these notes (the ones in a save); default all. */
  sectionIds?: ReadonlySet<string>;
};

/**
 * Every change that puts the team frame `frameId` right, as whole elements
 * (versions untouched). Layout and starter fixes are `fixes`; section tags,
 * which change nothing anyone sees, are `tags`.
 */
export function boardFixes(elements: readonly BoardEl[], frameId: string, options: FixOptions = {}): { fixes: BoardEl[]; tags: BoardEl[] } {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const frame = byId.get(frameId);
  if (!frame || frame.isDeleted || !isTeamFrame(frame)) return { fixes: [], tags: [] };
  const canon = canonicalFor(frame, elements);
  if (!canon) return { fixes: [], tags: [] };
  const fixes: BoardEl[] = [];

  for (const [id, piece] of canon.layout) {
    const fixed = fixPiece(byId.get(id), piece, frameId);
    if (fixed) fixes.push(fixed);
  }

  const f = canon.layout.get(frameId) ?? frame;
  const inThisFrame = (el: BoardEl) => {
    if (el.frameId === frameId) return true;
    if (el.frameId) return false;
    const c = centre(el);
    return c.x >= f.x && c.x <= f.x + f.width && c.y >= f.y && c.y <= f.y + f.height;
  };
  const tags: BoardEl[] = [];
  for (const el of elements) {
    if (el.isDeleted || el.id === frameId || canon.layout.has(el.id) || el.containerId || !inThisFrame(el)) continue;
    const cd = el.customData ?? {};
    // A copy of a column, title or label (pasted from here or another board): not part of this board's layout.
    if (hasLayoutKey(el) || el.type === "frame") {
      if (el.type !== "frame") fixes.push({ ...el, isDeleted: true });
      continue;
    }
    const starter = canon.starters.get(el.id);
    let next: BoardEl | null = null;
    if (starter) {
      const lost = Object.entries(starter).some(([k, v]) => JSON.stringify(cd[k]) !== JSON.stringify(v));
      if (lost) next = { ...el, customData: { ...cd, ...starter } };
    } else if ("elementalStarter" in cd) {
      // A copy of a starter is a plain note of its column: one core, one of each starter.
      const { elementalStarter: _s, ...rest } = cd;
      next = { ...el, customData: rest };
    }
    if (next) fixes.push(next);
    if (options.sections && isNote(el) && (!options.sectionIds || options.sectionIds.has(el.id))) {
      const base = next ?? el;
      const section = sectionAt(canon, base);
      if (section && base.customData?.[SECTION_KEY] !== section) {
        const tagged = { ...base, customData: { ...(base.customData ?? {}), [SECTION_KEY]: section } };
        if (next) fixes[fixes.length - 1] = tagged;
        else tags.push(tagged);
      }
    }
  }
  return { fixes, tags };
}

/** A summary of what is wrong with one team frame, for the repair script (counts only, no text). */
export function driftOf(elements: readonly BoardEl[], frameId: string): Record<string, number> {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const { fixes } = boardFixes(elements, frameId);
  const out: Record<string, number> = {};
  const add = (k: string) => (out[k] = (out[k] ?? 0) + 1);
  const canon = byId.get(frameId) ? canonicalFor(byId.get(frameId)!, elements) : null;
  for (const fix of fixes) {
    const before = byId.get(fix.id);
    if (canon?.layout.has(fix.id)) {
      if (!before) add("layoutMissing");
      else if (before.isDeleted) add("layoutDeleted");
      else if (before.locked !== true && fix.type !== "frame") add("layoutUnlocked");
      else add("layoutMoved");
    } else if (fix.isDeleted) add("layoutCopies");
    else if (canon?.starters.has(fix.id)) add("starterTagsLost");
    else add("starterCopies");
  }
  return out;
}
