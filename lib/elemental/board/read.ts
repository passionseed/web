import { EVIDENCE_ZONES, FRAME_TAG, isUnwritten, type EvidenceZone } from "./contract";

/**
 * Pure reader for an Elemental team whiteboard (whiteboards.elements jsonb).
 *
 * Bot-safe: imports only ./contract so web pages, scripts and the Discord bot
 * read a team's board the exact same way. Never exposes student text or PII:
 * note text is read only to tell a written note from an untouched template.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const ZONE_SET: ReadonlySet<string> = new Set<string>(EVIDENCE_ZONES);
const NOTE_TYPES = new Set(["rectangle", "ellipse", "diamond", "text"] as const);

export type BoardNoteType = "rectangle" | "ellipse" | "diamond" | "text";

export interface RawBinding {
  elementId?: unknown;
}

export interface RawBoardElement {
  id?: unknown;
  type?: unknown;
  x?: unknown;
  y?: unknown;
  width?: unknown;
  height?: unknown;
  isDeleted?: unknown;
  frameId?: unknown;
  containerId?: unknown;
  updated?: unknown;
  text?: unknown;
  originalText?: unknown;
  startBinding?: RawBinding | null;
  endBinding?: RawBinding | null;
  customData?: Record<string, unknown> | null;
}

interface LiveElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  frameId: string | null;
  containerId: string | null;
  updated: number | null;
  text: string | null;
  startBindingId: string | null;
  endBindingId: string | null;
  customData: Record<string, unknown> | null;
}

export interface TeamFrameInfo {
  id: string;
  teamId: string | null;
  label: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BoardNote {
  id: string;
  type: BoardNoteType;
  zone: EvidenceZone;
  card: string | null;
  source: string | null;
  updated: number | null;
  updatedBy: string | null;
  /** Which starter note it is (customData.elementalStarter: a column, "prototype" or "change"), or null. */
  starter: string | null;
}

export interface TeamBoardRead {
  frame: TeamFrameInfo | null;
  /** Written notes in each column. Starters and "+ เพิ่ม" notes nobody typed on are left out. */
  zones: Record<EvidenceZone, BoardNote[]>;
  /** Written notes per column, the test column's prototype and before → after notes not counted. */
  columns: Record<EvidenceZone, number>;
  /** The prototype starter (link or picture) has been filled in. */
  prototypeWritten: boolean;
  /** The before → after starter (E3.1) has been filled in. */
  changeWritten: boolean;
  /** Arrows between two of the problem map's notes (causes into the problem, the problem into effects). */
  mapArrows: number;
  /** Max `updated` (ms) over live elements inside the team frame, or null when none. */
  lastEdited: number | null;
  /** Distinct non-empty `customData.updatedBy` values inside the frame in the last 24h. */
  editorsLast24h: number;
}

export function isEvidenceZone(value: unknown): value is EvidenceZone {
  return typeof value === "string" && ZONE_SET.has(value);
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function isNoteType(type: string): type is BoardNoteType {
  return NOTE_TYPES.has(type as BoardNoteType);
}

/** A text element's own words: originalText (unwrapped) when it has one, else text. */
function textOf(el: RawBoardElement): string | null {
  if (typeof el.originalText === "string") return el.originalText;
  if (typeof el.text === "string") return el.text;
  return null;
}

function toLiveElement(raw: unknown): LiveElement | null {
  const el = asRecord(raw) as RawBoardElement | null;
  if (!el || el.isDeleted === true) return null;
  const id = asString(el.id);
  const type = asString(el.type);
  const x = asFiniteNumber(el.x);
  const y = asFiniteNumber(el.y);
  const width = asFiniteNumber(el.width);
  const height = asFiniteNumber(el.height);
  if (!id || !type || x === null || y === null || width === null || height === null) return null;
  const startBinding = asRecord(el.startBinding);
  const endBinding = asRecord(el.endBinding);
  return {
    id,
    type,
    x,
    y,
    width,
    height,
    frameId: asString(el.frameId),
    containerId: asString(el.containerId),
    updated: asFiniteNumber(el.updated),
    text: textOf(el),
    startBindingId: asString(startBinding?.elementId),
    endBindingId: asString(endBinding?.elementId),
    customData: asRecord(el.customData),
  };
}

function centreOf(el: { x: number; y: number; width: number; height: number }): { x: number; y: number } {
  return { x: el.x + el.width / 2, y: el.y + el.height / 2 };
}

function centreInBox(
  el: { x: number; y: number; width: number; height: number },
  box: { x: number; y: number; width: number; height: number },
): boolean {
  const c = centreOf(el);
  return c.x >= box.x && c.x <= box.x + box.width && c.y >= box.y && c.y <= box.y + box.height;
}

function emptyZones(): Record<EvidenceZone, BoardNote[]> {
  return Object.fromEntries(EVIDENCE_ZONES.map((z) => [z, [] as BoardNote[]])) as Record<EvidenceZone, BoardNote[]>;
}

function emptyColumns(): Record<EvidenceZone, number> {
  return Object.fromEntries(EVIDENCE_ZONES.map((z) => [z, 0])) as Record<EvidenceZone, number>;
}

/** Starters that sit in a column but are not that column's own notes. */
const SIDE_STARTERS = new Set(["prototype", "change"]);

/** Starters (and copies of them) that belong to the problem map. */
const MAP_STARTERS = new Set(["core", "cause", "effect", "others"]);

/**
 * The section a starter note (or a copy of one) belongs to when it sits in no
 * column: its column was deleted, or the note was dragged or grown past it.
 * Only for notes inside the team frame. Untagged stickies still count by position.
 */
function starterZone(el: LiveElement, frame: TeamFrameInfo): EvidenceZone | null {
  const starter = asString(el.customData?.elementalStarter);
  if (!starter) return null;
  if (el.frameId !== frame.id && !(el.frameId === null && centreInBox(el, frame))) return null;
  if (MAP_STARTERS.has(starter)) return "map";
  if (SIDE_STARTERS.has(starter)) return "test";
  return isEvidenceZone(starter) ? starter : null;
}

/** The column nearest a note's centre, side to side. */
function nearestZone(el: LiveElement, zoneRects: readonly { el: LiveElement; zone: EvidenceZone }[]): EvidenceZone | null {
  const c = centreOf(el);
  let best: { zone: EvidenceZone; d: number } | null = null;
  for (const z of zoneRects) {
    const d = c.x < z.el.x ? z.el.x - c.x : c.x > z.el.x + z.el.width ? c.x - z.el.x - z.el.width : 0;
    if (!best || d < best.d) best = { zone: z.zone, d };
  }
  return best?.zone ?? null;
}

function emptyResult(): TeamBoardRead {
  return {
    frame: null,
    zones: emptyZones(),
    columns: emptyColumns(),
    prototypeWritten: false,
    changeWritten: false,
    mapArrows: 0,
    lastEdited: null,
    editorsLast24h: 0,
  };
}

function isFrame(el: LiveElement): boolean {
  return el.type === "frame" || el.type === "magicframe";
}

function isLayoutElement(el: LiveElement): boolean {
  const cd = el.customData;
  if (!cd) return false;
  return Boolean(cd.zone || cd.zoneLabel || cd[FRAME_TAG.header] || cd.canvasHint || cd.cardTitle || cd.elementalDivider);
}

/**
 * Reads one Elemental team frame from raw Excalidraw elements.
 *
 * When `frameId` is given, reads that live frame; otherwise picks the first live
 * frame tagged with `customData[FRAME_TAG.team]`.
 */
export function readTeamBoard(
  elements: readonly unknown[] | null | undefined,
  frameId?: string,
  nowMs: number = Date.now(),
): TeamBoardRead {
  if (!Array.isArray(elements) || elements.length === 0) return emptyResult();

  const live: LiveElement[] = [];
  for (const raw of elements) {
    const el = toLiveElement(raw);
    if (el) live.push(el);
  }

  const targetFrame = frameId
    ? live.find((el) => isFrame(el) && el.id === frameId)
    : live.find((el) => isFrame(el) && asString(el.customData?.[FRAME_TAG.team]) !== null);

  if (!targetFrame) return emptyResult();

  const frame: TeamFrameInfo = {
    id: targetFrame.id,
    teamId: asString(targetFrame.customData?.[FRAME_TAG.team]),
    label: asString(targetFrame.customData?.[FRAME_TAG.label]),
    x: targetFrame.x,
    y: targetFrame.y,
    width: targetFrame.width,
    height: targetFrame.height,
  };

  // Bound texts attached to a container shape (sticky note labels, arrow labels).
  const boundTextByContainer = new Map<string, LiveElement[]>();
  const containerByBoundText = new Map<string, string>();
  for (const el of live) {
    if (el.type === "text" && el.containerId) {
      containerByBoundText.set(el.id, el.containerId);
      const list = boundTextByContainer.get(el.containerId);
      if (list) list.push(el);
      else boundTextByContainer.set(el.containerId, [el]);
    }
  }

  // Zones inside the team frame.
  const zoneRects: { el: LiveElement; zone: EvidenceZone; area: number }[] = [];
  const zoneIds = new Set<string>();
  for (const el of live) {
    const z = el.customData?.zone;
    if (!isEvidenceZone(z)) continue;
    if (el.frameId !== null && el.frameId !== frame.id) continue;
    if (el.frameId === null && !centreInBox(el, frame)) continue;
    zoneIds.add(el.id);
    zoneRects.push({ el, zone: z, area: Math.abs(el.width * el.height) });
  }
  // Smallest matching zone wins if two zone rectangles overlap.
  zoneRects.sort((a, b) => a.area - b.area);

  const zones = emptyZones();
  for (const el of live) {
    if (!isNoteType(el.type)) continue;
    if (el.containerId) continue;
    if (zoneIds.has(el.id) || isLayoutElement(el)) continue;
    if (el.frameId !== null && el.frameId !== frame.id) continue;

    // The section the save route stored on the note first (it survives a broken or moved column),
    // then the column under it, then its starter kind, then the nearest column.
    const tagged = el.customData?.section;
    const inFrame = el.frameId === frame.id || centreInBox(el, frame);
    const zone =
      (inFrame && isEvidenceZone(tagged) ? tagged : null) ??
      zoneRects.find((z) => centreInBox(el, z.el))?.zone ??
      starterZone(el, frame) ??
      (inFrame ? nearestZone(el, zoneRects) : null);
    if (!zone) continue;

    const boundTexts = boundTextByContainer.get(el.id) ?? [];
    // A starter or "+ เพิ่ม" note still reading as its template has nothing in it yet.
    const text = el.type === "text" ? el.text : boundTexts.map((bt) => bt.text ?? "").join("\n");
    if ("template" in (el.customData ?? {}) && isUnwritten(text, el.customData?.template)) continue;
    let latestUpdated = el.updated;
    let latestUpdatedBy = asString(el.customData?.updatedBy);
    for (const bt of boundTexts) {
      const btBy = asString(bt.customData?.updatedBy);
      if (bt.updated !== null && (latestUpdated === null || bt.updated >= latestUpdated)) {
        latestUpdated = bt.updated;
        if (btBy) latestUpdatedBy = btBy;
      } else if (!latestUpdatedBy && btBy) {
        latestUpdatedBy = btBy;
      }
    }

    zones[zone].push({
      id: el.id,
      type: el.type,
      zone,
      card: asString(el.customData?.card),
      source: asString(el.customData?.source),
      updated: latestUpdated,
      updatedBy: latestUpdatedBy,
      starter: asString(el.customData?.elementalStarter),
    });
  }

  const columns = emptyColumns();
  for (const zone of EVIDENCE_ZONES) {
    columns[zone] = zones[zone].filter((n) => !SIDE_STARTERS.has(n.starter ?? "")).length;
  }
  const written = (starter: string) => EVIDENCE_ZONES.some((z) => zones[z].some((n) => n.starter === starter));

  // Arrows end on a note's text or the note itself; both mean the note.
  const resolveEndpoint = (id: string | null): string | null => {
    if (!id) return null;
    return containerByBoundText.get(id) ?? id;
  };

  // Live elements inside the team frame (for last edit time and 24h editors).
  const inFrameIds = new Set<string>();
  const inFrame: LiveElement[] = [];
  const addInFrame = (el: LiveElement) => {
    if (inFrameIds.has(el.id)) return;
    inFrameIds.add(el.id);
    inFrame.push(el);
  };

  for (const el of live) {
    if (el.id === frame.id || isFrame(el)) continue;
    if (el.frameId === frame.id) {
      addInFrame(el);
    } else if (el.frameId === null && !el.containerId && centreInBox(el, frame)) {
      addInFrame(el);
    }
  }
  // Arrows not carrying frameId that connect to an element inside the frame.
  for (const el of live) {
    if (el.type !== "arrow" || el.frameId !== null) continue;
    const a = resolveEndpoint(el.startBindingId);
    const b = resolveEndpoint(el.endBindingId);
    if ((a && inFrameIds.has(a)) || (b && inFrameIds.has(b))) {
      addInFrame(el);
    }
  }
  // Bound text children of elements inside the frame.
  for (const el of live) {
    if (el.containerId && inFrameIds.has(el.containerId)) {
      addInFrame(el);
    }
  }

  // Arrows join two map notes (written or not: the link itself is the team's work).
  const mapNoteIds = new Set<string>();
  for (const el of live) {
    if (el.containerId || !isNoteType(el.type) || zoneIds.has(el.id) || isLayoutElement(el)) continue;
    if (el.frameId !== frame.id && !(el.frameId === null && centreInBox(el, frame))) continue;
    const z = (isEvidenceZone(el.customData?.section) ? el.customData?.section : null) ?? zoneRects.find((r) => centreInBox(el, r.el))?.zone ?? starterZone(el, frame);
    if (z === "map") mapNoteIds.add(el.id);
  }
  let mapArrows = 0;
  for (const el of live) {
    if (el.type !== "arrow") continue;
    const a = resolveEndpoint(el.startBindingId);
    const b = resolveEndpoint(el.endBindingId);
    if (a && b && a !== b && mapNoteIds.has(a) && mapNoteIds.has(b)) mapArrows += 1;
  }

  let lastEdited: number | null = null;
  const cutoff = nowMs - DAY_MS;
  const editors = new Set<string>();

  for (const el of inFrame) {
    if (el.updated !== null) {
      if (lastEdited === null || el.updated > lastEdited) {
        lastEdited = el.updated;
      }
      if (el.updated >= cutoff) {
        const by = asString(el.customData?.updatedBy);
        if (by) editors.add(by);
      }
    }
  }

  return {
    frame,
    zones,
    columns,
    prototypeWritten: written("prototype"),
    changeWritten: written("change"),
    mapArrows,
    lastEdited,
    editorsLast24h: editors.size,
  };
}
