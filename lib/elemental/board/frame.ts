import { keyBetween } from "../canvas/fracIndex";
import { SHIFT_CARD_HEIGHT, SHIFT_CARD_WIDTH, SLOT_GAP, ZONE_HEADER, ZONE_PAD } from "../canvas/geometry";
import { BOUND_TEXT_PADDING, layoutNoteText, NOTE_FONT_FAMILY, NOTE_LINE_HEIGHT, NOTE_TEXT_COLOR } from "../canvas/note";
import { EVIDENCE_ZONES, type EvidenceZone, FRAME_TAG, type StarterKind } from "./contract";
import { BOARD_COPY } from "./copy";

/**
 * Builds the board a team starts with: full Excalidraw elements (not
 * skeletons), so SQL can save them as they are when the bot makes the board.
 * Bot-safe: imports only lib/elemental.
 *
 * Six columns side by side, read left to right, under the plot label and a
 * one-line flow. Each column is a locked, softly tinted rectangle (the zone)
 * with its title above it and a grey line at its top, holding starter notes
 * with "…" blanks for the team to type over. The frame is a SHIFT project
 * canvas (customData.project), owned by the board owner with the team as its
 * editors (elemental_bot_board_access keeps them in step), so the board's own
 * "+ เพิ่ม", canvas fit and canvas link checks work on it. Ids come from the
 * team id, so building twice gives the same elements.
 */

export type Box = { x: number; y: number; width: number; height: number };
export type ZoneSpec = Box & { zone: EvidenceZone };

/** Two notes side by side, inside the zone's padding. */
const COLUMN_WIDTH = 2 * SHIFT_CARD_WIDTH + SLOT_GAP + 2 * ZONE_PAD;
const COLUMN_GAP = 16;
/** Room for three lines of notes: two above the features column's line and one of parked ideas below it. Columns grow as notes are added. */
const COLUMN_HEIGHT = 800;
const ROW_WIDTH = EVIDENCE_ZONES.length * COLUMN_WIDTH + (EVIDENCE_ZONES.length - 1) * COLUMN_GAP;
const FRAME_PAD = 40;
/** Room above the columns for the plot label, the flow line and the column titles. */
const FRAME_TOP = 172;
/** Excalidraw sizes a frame from its children when x or y is 0, so start away from the origin. */
const ORIGIN = 100;
const TITLE_SIZE = 24;
const LINE_SIZE = 16;
/** The grey line leaves the column's top-right corner to the "+ เพิ่ม" button. */
const ADD_BUTTON_ROOM = 96;
/** A rough character width, as a share of the font size (Nunito, Thai and Latin mixed). */
const CHAR_WIDTH = 0.62;
/** One line of notes: a note's height and the gap under it (zoneFreeSlot's step). */
const NOTE_LINE = SHIFT_CARD_HEIGHT + SLOT_GAP;
const COLUMN_TINT = "#f4f1ea";
const DIVIDER_COLOR = "#b9b2a2";

/** Each column's note colour, from the SHIFT sticky colours where the column is a SHIFT kind. */
export const NOTE_COLOR: Record<StarterKind, string> = {
  target: "#d7b8ff",
  interview: "#ffe680",
  problem: "#ffb3d1",
  idea: "#ffc58a",
  test: "#a8d8ff",
  pitch: "#b5f0b0",
  prototype: "#ffffff",
  change: "#99e9f2",
};

/** The SHIFT card kind each starter is (versions, whiteboard:read); none for pitch. */
const STARTER_CARD: Record<StarterKind, string | null> = {
  target: "target",
  interview: "interview",
  problem: "problem",
  idea: "idea",
  test: "test",
  pitch: null,
  prototype: "ship",
  change: "pivot",
};

/** The columns, relative to the frame's inner top-left (below the titles). */
export function boardZones(): ZoneSpec[] {
  return EVIDENCE_ZONES.map((zone, i) => ({
    zone,
    x: i * (COLUMN_WIDTH + COLUMN_GAP),
    y: 0,
    width: COLUMN_WIDTH,
    height: COLUMN_HEIGHT,
  }));
}

export const FRAME_SIZE = {
  width: ROW_WIDTH + 2 * FRAME_PAD,
  height: FRAME_TOP + COLUMN_HEIGHT + FRAME_PAD,
};

/** Where the grey line wraps, and how many lines it may take above the notes. */
export const LINE_LAYOUT = { width: COLUMN_WIDTH - 2 * ZONE_PAD - ADD_BUTTON_ROOM, fontSize: LINE_SIZE, top: 16, charWidth: CHAR_WIDTH };

/** The frame id for a team: stable, and within the canvas link's [A-Za-z0-9_-]{1,100}. */
export const teamFrameId = (teamId: string) => `elemental-${teamId}`;

/** FNV-1a folded into Excalidraw's 31-bit seed range (never 0), as lib/elemental/canvas/note.ts does. */
function hash31(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) % 0x7ffffffe) + 1;
}

/** Characters that take up width: Thai vowel and tone marks sit on the letter before them. */
export const visibleLength = (s: string) => s.replace(/[ัิ-ฺ็-๎]/g, "").length;

/** Breaks a line at spaces so it fits `width` at `fontSize` (Excalidraw does not wrap free text). */
export function wrapLabel(value: string, width: number, fontSize: number): string {
  const max = Math.max(8, Math.floor(width / (fontSize * CHAR_WIDTH)));
  const lines: string[] = [];
  for (const word of value.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && visibleLength(`${last} ${word}`) <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.join("\n");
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

/** A starter note's place in its column: which of the two note columns, and its top from the zone's inner top. */
type Slot = { col: 0 | 1; top: number };

/**
 * The starters in each column, in reading order, and where they sit: on
 * zoneFreeSlot's grid, so "+ เพิ่ม" and bot notes fill the gaps after them.
 */
function starters(): Record<EvidenceZone, { kind: StarterKind; text: string; slot: Slot }[]> {
  const copies = (zone: EvidenceZone) => {
    const text = BOARD_COPY.columns[zone].note;
    return Array.from({ length: BOARD_COPY.starterCount[zone] }, (_, i) => ({
      kind: zone as StarterKind,
      text,
      slot: { col: (i % 2) as 0 | 1, top: Math.floor(i / 2) * NOTE_LINE },
    }));
  };
  return {
    target: copies("target"),
    interview: copies("interview"),
    problem: copies("problem"),
    idea: copies("idea"),
    // The prototype and the before → after sit above the test notes, so bot notes never land on them.
    test: [
      { kind: "prototype", text: BOARD_COPY.prototype, slot: { col: 0, top: 0 } },
      { kind: "change", text: BOARD_COPY.change, slot: { col: 1, top: 0 } },
      ...copies("test").map((s) => ({ ...s, slot: { col: s.slot.col, top: s.slot.top + NOTE_LINE } })),
    ],
    pitch: copies("pitch"),
  };
}

/** The features column's line: below two lines of notes (room for three features), in the gap before the third. */
export const DIVIDER_TOP = 2 * NOTE_LINE - SLOT_GAP / 2 - 1;

/**
 * The board's elements in index order: the plot label and flow line, then
 * each column (its zone, title, grey line, any divider, and its starter
 * notes, each rectangle before its text), then the frame itself (a frame's
 * index is above its children's, as Excalidraw writes a new frame).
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

  /** A note as the editor makes one: a rectangle in its colour and its bound text, sized to the text. */
  const note = (id: string, x: number, y: number, kind: StarterKind, value: string): BoardElement[] => {
    // As bot notes are laid out: note-sized, the text a size smaller when it needs it, so starters stay on the slot grid.
    const layout = layoutNoteText(value);
    const height = layout.rectHeight;
    const color = NOTE_COLOR[kind];
    const card = STARTER_CARD[kind];
    const rect = base(id, "rectangle", { x, y, width: SHIFT_CARD_WIDTH, height }, {
      strokeColor: kind === "prototype" ? DIVIDER_COLOR : color,
      backgroundColor: color,
      strokeWidth: 1,
      strokeStyle: kind === "prototype" ? "dashed" : "solid",
      roundness: { type: 3, value: 10 },
      boundElements: [{ id: `${id}-t`, type: "text" }],
      locked: false,
      customData: { ...(card ? { card } : {}), template: value, elementalStarter: kind, ...who },
    });
    const label = base(`${id}-t`, "text", { x: x + BOUND_TEXT_PADDING, y: y + BOUND_TEXT_PADDING, width: layout.textWidth, height: layout.textHeight }, {
      strokeColor: NOTE_TEXT_COLOR,
      roughness: 1,
      locked: false,
      text: layout.text,
      fontSize: layout.fontSize,
      fontFamily: NOTE_FONT_FAMILY,
      textAlign: "left",
      verticalAlign: "top",
      containerId: id,
      originalText: value,
      autoResize: true,
      lineHeight: NOTE_LINE_HEIGHT,
      customData: { ...who },
    });
    return [rect, label];
  };

  const fx = ORIGIN;
  const fy = ORIGIN;
  const ox = fx + FRAME_PAD;
  const oy = fy + FRAME_TOP;
  const out: BoardElement[] = [
    text(`${frameId}-header`, ox, fy + 24, BOARD_COPY.header(input.label), 32, { [FRAME_TAG.header]: true }),
    text(`${frameId}-flow`, ox, fy + 76, BOARD_COPY.flow, 20, { canvasHint: true }, 60),
  ];
  const plan = starters();
  boardZones().forEach((z) => {
    const copy = BOARD_COPY.columns[z.zone];
    const zx = ox + z.x;
    const zid = `${frameId}-zone-${z.zone}`;
    out.push(
      base(zid, "rectangle", { x: zx, y: oy + z.y, width: z.width, height: z.height }, {
        strokeColor: "transparent",
        backgroundColor: COLUMN_TINT,
        roundness: { type: 3 },
        customData: { ...who, zone: z.zone, title: copy.title, minHeight: z.height, note: { text: copy.note, color: NOTE_COLOR[z.zone] } },
      }),
      text(`${zid}-title`, zx + ZONE_PAD, oy - TITLE_SIZE * 1.35 - 10, copy.title, TITLE_SIZE, { zoneLabel: z.zone }),
      text(`${zid}-label`, zx + ZONE_PAD, oy + z.y + LINE_LAYOUT.top, wrapLabel(copy.line, LINE_LAYOUT.width, LINE_SIZE), LINE_SIZE, { zoneLabel: z.zone }, 60),
    );
    const innerX = zx + ZONE_PAD;
    const innerY = oy + z.y + ZONE_HEADER;
    if (z.zone === "idea") {
      // The line parked ideas go under: a thin locked bar, and its label as an obstacle so notes skip it.
      const width = z.width - 2 * ZONE_PAD;
      out.push(
        base(`${zid}-divider`, "rectangle", { x: innerX, y: innerY + DIVIDER_TOP, width, height: 2 }, {
          strokeColor: "transparent",
          backgroundColor: DIVIDER_COLOR,
          customData: { ...who, elementalDivider: true },
        }),
        text(`${zid}-parked`, innerX, innerY + DIVIDER_TOP + 8, BOARD_COPY.parked, LINE_SIZE, { elementalDivider: true }, 60),
      );
    }
    plan[z.zone].forEach((s, i) => {
      const x = innerX + s.slot.col * (SHIFT_CARD_WIDTH + SLOT_GAP);
      out.push(...note(`${zid}-starter-${i}`, x, innerY + s.slot.top, s.kind, s.text));
    });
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
        // Cards keep their own versions: nobody presses "เก็บเวอร์ชัน" (lib/whiteboard/auto-versions.ts).
        autoVersions: true,
      },
    }),
  );
  return out;
}

/** Whether every column the contract lists is drawn (a guard for the layout table). */
export const coversAllZones = () => EVIDENCE_ZONES.every((z) => boardZones().some((s) => s.zone === z));
