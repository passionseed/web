import { BOARD_NOTE_KINDS, EVIDENCE_ZONES, FRAME_TAG, type BoardNoteKind, type EvidenceZone } from "./contract";

/**
 * Pure reader for an Elemental team whiteboard (whiteboards.elements jsonb).
 *
 * Bot-safe: imports only ./contract so web pages, scripts and the Discord bot
 * read a team's board the exact same way. Never exposes student text or PII.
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
}

export interface PainNode {
  id: string;
  interviewCount: number;
  interviewIds: string[];
}

export interface FeatureNode {
  id: string;
  kind: "painkiller" | "vitamin";
  painIds: string[];
}

export interface OpportunityMap {
  pains: PainNode[];
  features: FeatureNode[];
  topPainInterviews: number;
  painkillers: number;
  vitamins: number;
}

export interface TeamBoardRead {
  frame: TeamFrameInfo | null;
  zones: Record<EvidenceZone, BoardNote[]>;
  notesByKind: Record<BoardNoteKind, number>;
  opportunityMap: OpportunityMap;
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

function emptyNotesByKind(): Record<BoardNoteKind, number> {
  return Object.fromEntries(BOARD_NOTE_KINDS.map((k) => [k, 0])) as Record<BoardNoteKind, number>;
}

function emptyResult(): TeamBoardRead {
  return {
    frame: null,
    zones: emptyZones(),
    notesByKind: emptyNotesByKind(),
    opportunityMap: { pains: [], features: [], topPainInterviews: 0, painkillers: 0, vitamins: 0 },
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
  return Boolean(cd.zone || cd.zoneLabel || cd[FRAME_TAG.header] || cd.canvasHint || cd.cardTitle);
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

    const match = zoneRects.find((z) => centreInBox(el, z.el));
    if (!match) continue;

    const boundTexts = boundTextByContainer.get(el.id) ?? [];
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

    zones[match.zone].push({
      id: el.id,
      type: el.type,
      zone: match.zone,
      card: asString(el.customData?.card),
      source: asString(el.customData?.source),
      updated: latestUpdated,
      updatedBy: latestUpdatedBy,
    });
  }

  const notesByKind = emptyNotesByKind();
  for (const kind of BOARD_NOTE_KINDS) {
    notesByKind[kind] = zones[kind].length;
  }

  // Opportunity map: undirected bindings across all live arrows.
  const resolveEndpoint = (id: string | null): string | null => {
    if (!id) return null;
    return containerByBoundText.get(id) ?? id;
  };
  const neighbors = new Map<string, Set<string>>();
  const addEdge = (a: string, b: string) => {
    let set = neighbors.get(a);
    if (!set) {
      set = new Set<string>();
      neighbors.set(a, set);
    }
    set.add(b);
  };
  for (const el of live) {
    if (el.type !== "arrow") continue;
    const a = resolveEndpoint(el.startBindingId);
    const b = resolveEndpoint(el.endBindingId);
    if (!a || !b || a === b) continue;
    addEdge(a, b);
    addEdge(b, a);
  }

  const interviewIds = new Set(zones.interview.map((n) => n.id));
  const painIds = new Set(zones.pain.map((n) => n.id));

  const pains: PainNode[] = zones.pain.map((p) => {
    const linked = [...(neighbors.get(p.id) ?? [])].filter((id) => interviewIds.has(id));
    return { id: p.id, interviewCount: linked.length, interviewIds: linked };
  });

  const features: FeatureNode[] = zones.idea.map((f) => {
    const linked = [...(neighbors.get(f.id) ?? [])].filter((id) => painIds.has(id));
    return { id: f.id, kind: linked.length > 0 ? "painkiller" : "vitamin", painIds: linked };
  });

  const topPainInterviews = pains.reduce((max, p) => Math.max(max, p.interviewCount), 0);
  const painkillers = features.filter((f) => f.kind === "painkiller").length;
  const vitamins = features.length - painkillers;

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
    notesByKind,
    opportunityMap: { pains, features, topPainInterviews, painkillers, vitamins },
    lastEdited,
    editorsLast24h: editors.size,
  };
}
