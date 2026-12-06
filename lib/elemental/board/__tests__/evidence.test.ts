/**
 * The board evidence rule (evidence.ts): one rule for the mentors' evidence
 * view (buildTeamEvidence's `filled`) and the bot's island growth
 * (evidenceBoxes -> elemental_teams.evidence_boxes).
 */
import { buildTeamEvidence, type TeamEvidenceInput } from "@/lib/hackathon/elemental/team-evidence";

import { EVIDENCE_ZONES, FRAME_TAG, type EvidenceZone } from "../contract";
import {
  ALL_BOXES,
  TESTER_ZONE,
  boxesFilled,
  cleanBoxes,
  evidenceBoxes,
  evidenceWords,
  filledZones,
  zoneBit,
  zoneIsFilled,
} from "../evidence";
import { buildTeamFrame } from "../frame";

const NOW_MS = Date.parse("2026-12-07T12:00:00Z");
const TEAM_ID = "11111111-2222-4333-8444-555555555555";
const AUTHOR = "99999999-8888-4777-8666-555555555555";

type Note = { id: string; zone: EvidenceZone; text: string; extra?: Record<string, unknown> };

/** A frame with one column per zone and a sticky (rectangle + bound text) per note. */
function board(notes: Note[]): unknown[] {
  const els: unknown[] = [
    {
      id: "frame-1",
      type: "frame",
      x: 0,
      y: 0,
      width: 400 * EVIDENCE_ZONES.length,
      height: 400,
      updated: NOW_MS,
      customData: { [FRAME_TAG.team]: TEAM_ID, [FRAME_TAG.label]: "water-03" },
    },
    ...EVIDENCE_ZONES.map((zone, i) => ({
      id: `z-${zone}`,
      type: "rectangle",
      x: i * 400,
      y: 0,
      width: 380,
      height: 380,
      frameId: "frame-1",
      locked: true,
      customData: { zone, title: zone, minHeight: 380 },
    })),
  ];
  for (const n of notes) {
    const i = EVIDENCE_ZONES.indexOf(n.zone);
    els.push(
      { id: n.id, type: "rectangle", x: i * 400 + 100, y: 100, width: 100, height: 80, frameId: "frame-1", updated: NOW_MS, customData: { createdBy: AUTHOR, updatedBy: AUTHOR, ...n.extra } },
      { id: `${n.id}-t`, type: "text", x: i * 400 + 105, y: 105, width: 90, height: 60, frameId: "frame-1", containerId: n.id, text: n.text, originalText: n.text, updated: NOW_MS },
    );
  }
  // What the SQL trim leaves out: a freedraw, an image, an arrow, a deleted note.
  els.push(
    { id: "pen", type: "freedraw", x: 500, y: 100, width: 10, height: 10, frameId: "frame-1", points: [[0, 0]] },
    { id: "pic", type: "image", x: 900, y: 100, width: 10, height: 10, frameId: "frame-1", fileId: "f" },
    { id: "arr", type: "arrow", x: 100, y: 100, width: 10, height: 10, frameId: "frame-1" },
    { id: "gone", type: "rectangle", x: 1300, y: 100, width: 100, height: 80, frameId: "frame-1", isDeleted: true },
    { id: "gone-t", type: "text", x: 1305, y: 105, width: 90, height: 60, containerId: "gone", text: "deleted words", originalText: "deleted words", isDeleted: true },
  );
  return els;
}

/** The same trim elemental_bot_evidence_inputs does in SQL (elemental__evidence_elements). */
const KEPT_TYPES = new Set(["frame", "magicframe", "rectangle", "ellipse", "diamond", "text"]);
const KEPT_CUSTOM = ["zone", "section", "template", "elementalStarter", "source", "card", "elementalTeam", "elementalLabel", "elementalHeader", "zoneLabel", "canvasHint", "cardTitle", "elementalDivider"];
function trimLikeSql(elements: unknown[]): unknown[] {
  return (elements as Record<string, unknown>[])
    .filter((e) => e.isDeleted !== true)
    .filter((e) => KEPT_TYPES.has(String(e.type)) || (e.customData && typeof e.customData === "object" && "zone" in (e.customData as object)))
    .map((e) => {
      const cd = e.customData && typeof e.customData === "object" ? (e.customData as Record<string, unknown>) : null;
      const out: Record<string, unknown> = {
        id: e.id ?? null,
        type: e.type ?? null,
        x: e.x ?? null,
        y: e.y ?? null,
        width: e.width ?? null,
        height: e.height ?? null,
        frameId: e.frameId ?? null,
        containerId: e.containerId ?? null,
        originalText: e.originalText ?? null,
        customData: cd ? Object.fromEntries(Object.entries(cd).filter(([k]) => KEPT_CUSTOM.includes(k))) : null,
      };
      if (e.text !== e.originalText) out.text = e.text ?? null;
      return out;
    });
}

function viewBoxes(elements: unknown[], testers: number): number {
  const input: TeamEvidenceInput = {
    team: { id: TEAM_ID, element: "water", slot: 3, hackathonTeamId: null },
    boardName: null,
    boardHidden: false,
    elements,
    testers: Array.from({ length: testers }, (_, i) => ({ at: new Date(NOW_MS - i * 60_000).toISOString(), tried: "x", changed: null })),
    boardId: null,
    audience: "owner",
    nowMs: NOW_MS,
  };
  const ev = buildTeamEvidence(input);
  let mask = 0;
  ev.blocks.forEach((b, i) => {
    if (b.count > 0 || (b.zone === TESTER_ZONE && ev.testerCount > 0)) mask |= 1 << i;
  });
  expect(boxesFilled(mask)).toBe(ev.filled);
  return mask;
}

const CASES: { name: string; notes: Note[]; testers: number; expected: EvidenceZone[] }[] = [
  { name: "an empty board", notes: [], testers: 0, expected: [] },
  { name: "a /tester entry alone fills the test column", notes: [], testers: 2, expected: ["test"] },
  { name: "one written note per column fills all seven", notes: EVIDENCE_ZONES.map((zone, i) => ({ id: `n${i}`, zone, text: `ข้อ ${i}` })), testers: 0, expected: [...EVIDENCE_ZONES] },
  {
    name: "an untouched starter and a bot note count for nothing",
    notes: [
      { id: "s1", zone: "test", text: "ก่อน: ... หลัง: ...", extra: { template: "ก่อน: ... หลัง: ...", elementalStarter: "change" } },
      { id: "b1", zone: "interview", text: "ลองอะไร: แอป", extra: { source: "tester", card: "test" } },
    ],
    testers: 0,
    expected: [],
  },
  {
    name: "a written starter counts; a note that is only a person line does not",
    notes: [
      { id: "s1", zone: "test", text: "ก่อน: ถังรั่ว หลัง: ใส่ตะแกรง", extra: { template: "ก่อน: ... หลัง: ...", elementalStarter: "change" } },
      { id: "p1", zone: "interview", text: "คนที่คุย (ไม่ใส่ชื่อ): ป้าขายผัก" },
      { id: "p2", zone: "target", text: "  " },
    ],
    testers: 0,
    expected: ["test"],
  },
  {
    name: "a note held back for a contact still counts",
    notes: [{ id: "h1", zone: "problem", text: "ไลน์ mint_2010 ถามได้" }],
    testers: 0,
    expected: ["problem"],
  },
];

describe("evidenceBoxes", () => {
  it.each(CASES)("$name, the same as the evidence view", ({ notes, testers, expected }) => {
    const elements = board(notes);
    const boxes = evidenceBoxes(elements, testers, NOW_MS);
    expect(filledZones(boxes)).toEqual(expected);
    expect(boxes).toBe(viewBoxes(elements, testers));
  });

  it.each(CASES)("$name, read through the SQL trim", ({ notes, testers }) => {
    const elements = board(notes);
    expect(evidenceBoxes(trimLikeSql(elements), testers, NOW_MS)).toBe(evidenceBoxes(elements, testers, NOW_MS));
  });

  it("reads a fresh board from the frame builder as empty, and through the trim too", () => {
    const fresh = buildTeamFrame({ teamId: TEAM_ID, label: "water-03", ownerId: AUTHOR, now: NOW_MS });
    expect(evidenceBoxes(fresh, 0)).toBe(0);
    expect(evidenceBoxes(trimLikeSql(fresh as unknown[]), 0)).toBe(0);
    expect(evidenceBoxes(fresh, 1)).toBe(zoneBit("test"));
  });

  it("reads missing or broken input as empty, never throwing", () => {
    expect(evidenceBoxes(null, 0)).toBe(0);
    expect(evidenceBoxes(undefined, 0)).toBe(0);
    expect(evidenceBoxes([null, 1, "x", { id: 5 }], 0)).toBe(0);
  });
});

describe("the bitmask", () => {
  it("puts column i at bit i, in the board's order", () => {
    expect(EVIDENCE_ZONES.map(zoneBit)).toEqual([1, 2, 4, 8, 16, 32, 64]);
    expect(ALL_BOXES).toBe(127);
    expect(filledZones(ALL_BOXES)).toEqual([...EVIDENCE_ZONES]);
    expect(filledZones(zoneBit("map") | zoneBit("pitch"))).toEqual(["map", "pitch"]);
  });

  it("counts filled columns, reading anything out of range as 0", () => {
    expect([0, 1, 5, 127].map(boxesFilled)).toEqual([0, 1, 2, 7]);
    expect([128, -1, 1.5, "7", null, undefined].map(cleanBoxes)).toEqual([0, 0, 0, 7, 0, 0]);
  });

  it("fills the test column with a /tester entry, no other column", () => {
    expect(zoneIsFilled("test", 0, 1)).toBe(true);
    expect(zoneIsFilled("idea", 0, 1)).toBe(false);
    expect(zoneIsFilled("idea", 1, 0)).toBe(true);
  });

  it("keeps only the words that count", () => {
    expect(evidenceWords("คนที่คุย: ลุง\n\n  เราจะแก้:  ปุ่ม  ")).toBe("เราจะแก้: ปุ่ม");
    expect(evidenceWords("\"เขาพูดว่าดี\"")).toBe("");
  });
});
