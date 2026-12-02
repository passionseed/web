import { keyBetween } from "../canvas/fracIndex";
import { ZONE_HEADER, ZONE_PAD } from "../canvas/geometry";
import { EVIDENCE_ZONES, type EvidenceZone, FRAME_TAG } from "./contract";
import { BOARD_COPY } from "./copy";

/**
 * Builds the evidence frame a team's private board starts with: full
 * Excalidraw elements (not skeletons), so SQL can save them as they are when
 * the bot makes the board. Bot-safe: imports only lib/elemental.
 *
 * The frame is a SHIFT project canvas (customData.project), owned by the board
 * owner with the team as its editors (elemental_bot_board_access keeps the
 * editors in step with the team), so the board's own canvas tools, +เพิ่ม and
 * the canvas link checks all work on it. Zones and their labels are locked so
 * notes can be dragged over them. Ids are derived from the team id, so
 * building twice gives the same elements.
 */

export type Box = { x: number; y: number; width: number; height: number };
export type ZoneSpec = Box & { zone: EvidenceZone };

const ROW_WIDTH = 2224;
const ROW_HEIGHT = 420;
const ZONE_GAP = 16;
const FRAME_PAD = 40;
/** Room above the zones for the header and the hint. */
const FRAME_TOP = 132;
/** Excalidraw sizes a frame from its children when x or y is 0, so start away from the origin. */
const ORIGIN = 100;
/** Zone titles and questions: title and up to two question lines fit in ZONE_HEADER. */
const LABEL_SIZE = 20;
/** A rough character width, as a share of the font size (Nunito, Thai and Latin mixed). */
const CHAR_WIDTH = 0.62;
/** Left zone, middle zone; the right zone takes what is left of the row. */
const COLUMNS = [560, 840];

const ROWS: EvidenceZone[][] = [
  ["target", "interview", "pain"],
  ["problem", "idea", "test"],
  ["pivot", "pitch", "mentor"],
];

/** Tints, from the SHIFT sticky colours where the zone is a SHIFT kind. */
export const ZONE_COLORS: Record<EvidenceZone, string> = {
  target: "#d7b8ff",
  interview: "#ffe680",
  pain: "#ffc9c9",
  problem: "#ffb3d1",
  idea: "#ffc58a",
  test: "#a8d8ff",
  pivot: "#99e9f2",
  pitch: "#b5f0b0",
  mentor: "#e3e3e3",
};

/** The zones, relative to the frame's inner top-left (below the header). */
export function boardZones(): ZoneSpec[] {
  const out: ZoneSpec[] = [];
  ROWS.forEach((row, r) => {
    let x = 0;
    row.forEach((zone, i) => {
      const last = i === row.length - 1;
      const width = last ? ROW_WIDTH - x : COLUMNS[i];
      out.push({ zone, x, y: r * (ROW_HEIGHT + ZONE_GAP), width, height: ROW_HEIGHT });
      x += width + ZONE_GAP;
    });
  });
  return out;
}

export const FRAME_SIZE = {
  width: ROW_WIDTH + 2 * FRAME_PAD,
  height: FRAME_TOP + ROWS.length * ROW_HEIGHT + (ROWS.length - 1) * ZONE_GAP + FRAME_PAD,
};

/** The frame id for a team: stable, and within the canvas link's [A-Za-z0-9_-]{1,100}. */
export const teamFrameId = (teamId: string) => `elemental-${teamId}`;

/** Thai vowel and tone marks sit above or below the letter before them and take no width. */
const THAI_MARKS = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g;
/** How many characters wide a line looks. */
export const visibleLength = (line: string) => line.replace(THAI_MARKS, "").length;

/** FNV-1a folded into Excalidraw's 31-bit seed range (never 0), as lib/elemental/canvas/note.ts does. */
function hash31(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) % 0x7ffffffe) + 1;
}

export type FrameInput = {
  teamId: string;
  /** The plot label, like "water-03" (plotLabel in contract.ts). Never a name or a school. */
  label: string;
  /** The board owner: createdBy, updatedBy and the canvas owner. */
  ownerId: string;
  /** Team members' user ids who may edit the canvas (elemental_bot_board_access rewrites them later). */
  editors?: string[];
  now?: number;
};

export type BoardElement = Record<string, unknown> & { id: string; type: string; index: string };

/**
 * The frame's elements in index order: header, hint, then each zone and its
 * label, then the frame itself (a frame's index is above its children's, as
 * Excalidraw writes a new frame).
 */
export function buildTeamFrame(input: FrameInput): BoardElement[] {
  if (!/^[0-9a-f-]{36}$/i.test(input.teamId)) throw new Error("buildTeamFrame: teamId must be a uuid");
  if (!/^[a-z]+-\d{2,3}$/.test(input.label)) throw new Error("buildTeamFrame: label must be a plot label like water-03");
  if (!input.ownerId) throw new Error("buildTeamFrame: ownerId is required");
  const now = input.now ?? Date.now();
  const frameId = teamFrameId(input.teamId);
  const who = { createdBy: input.ownerId, updatedBy: input.ownerId };
  let index: string | null = null;
  const next = () => (index = keyBetween(index, null));

  const base = (id: string, type: string, box: Box, extra: Record<string, unknown>): BoardElement => ({
    id,
    type,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    angle: 0,
    strokeColor: "#1e1e1e",
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId,
    index: next(),
    roundness: null,
    seed: hash31(`seed:${id}`),
    version: 1,
    versionNonce: hash31(`nonce:${id}:1`),
    isDeleted: false,
    boundElements: [],
    updated: now,
    link: null,
    locked: true,
    ...extra,
  });

  const text = (id: string, x: number, y: number, value: string, fontSize: number, customData: Record<string, unknown>, opacity = 100) => {
    const lines = value.split("\n");
    const width = Math.ceil(Math.max(...lines.map(visibleLength)) * fontSize * CHAR_WIDTH);
    const height = Math.ceil(lines.length * fontSize * 1.35);
    return base(id, "text", { x, y, width, height }, {
      opacity,
      text: value,
      originalText: value,
      fontSize,
      fontFamily: 6,
      textAlign: "left",
      verticalAlign: "top",
      containerId: null,
      autoResize: true,
      lineHeight: 1.35,
      customData: { ...who, ...customData },
    });
  };

  /** Breaks a line at spaces so it fits `width` at `fontSize` (Excalidraw does not wrap free text). */
  const wrap = (value: string, width: number, fontSize: number) => {
    const max = Math.max(8, Math.floor(width / (fontSize * CHAR_WIDTH)));
    const lines: string[] = [];
    for (const word of value.split(" ")) {
      const last = lines[lines.length - 1];
      if (last !== undefined && visibleLength(last + " " + word) <= max) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines.join("\n");
  };

  const fx = ORIGIN;
  const fy = ORIGIN;
  const ox = fx + FRAME_PAD;
  const oy = fy + FRAME_TOP;
  const out: BoardElement[] = [
    text(`${frameId}-header`, ox, fy + 20, BOARD_COPY.header(input.label), 32, { [FRAME_TAG.header]: true }),
    text(`${frameId}-hint`, ox, fy + 76, BOARD_COPY.hint, 20, { canvasHint: true }, 60),
  ];
  boardZones().forEach((z) => {
    const copy = BOARD_COPY.zones[z.zone];
    out.push(
      base(`${frameId}-zone-${z.zone}`, "rectangle", { x: ox + z.x, y: oy + z.y, width: z.width, height: z.height }, {
        strokeColor: "transparent",
        backgroundColor: ZONE_COLORS[z.zone],
        opacity: 35,
        roundness: { type: 3 },
        customData: { ...who, zone: z.zone },
      }),
      text(`${frameId}-zone-${z.zone}-label`, ox + z.x + ZONE_PAD, oy + z.y + 12, `${copy.title}\n${wrap(copy.question, z.width - 2 * ZONE_PAD, LABEL_SIZE)}`, LABEL_SIZE, {
        zoneLabel: z.zone,
      }),
    );
    if (z.zone === "problem") {
      // The template, below the title, for the team to overwrite (unlocked; not a zone label).
      const t = text(`${frameId}-problem-template`, ox + z.x + ZONE_PAD, oy + z.y + ZONE_HEADER, wrap(BOARD_COPY.problemTemplate, z.width - 2 * ZONE_PAD, 20), 20, {}, 60);
      out.push({ ...t, locked: false });
    }
  });
  const editors = [...new Set((input.editors ?? []).filter((id) => id !== input.ownerId))].sort();
  out.push(
    base(frameId, "frame", { x: fx, y: fy, width: FRAME_SIZE.width, height: FRAME_SIZE.height }, {
      frameId: null,
      locked: false,
      roughness: 0,
      name: input.label,
      customData: {
        ...who,
        project: frameId,
        owner: input.ownerId,
        editors,
        [FRAME_TAG.team]: input.teamId,
        [FRAME_TAG.label]: input.label,
      },
    }),
  );
  return out;
}

/** Whether every zone the contract lists is drawn (a guard for the layout table). */
export const coversAllZones = () => EVIDENCE_ZONES.every((z) => boardZones().some((s) => s.zone === z));

