import { EVIDENCE_ZONES, FRAME_TAG, type EvidenceZone } from "../board/contract";
import { buildTeamFrame } from "../board/frame";
import { readTeamBoard, type RawBoardElement } from "../board/read";

const NOW = Date.UTC(2026, 11, 7, 12, 0, 0); // 2026-12-07T12:00:00Z
const HOUR = 60 * 60 * 1000;

function makeFrame(id: string, teamId: string, label: string, x = 0, y = 0, width = 2000, height = 1400): RawBoardElement {
  return {
    id,
    type: "frame",
    x,
    y,
    width,
    height,
    isDeleted: false,
    customData: {
      project: `proj-${teamId}`,
      [FRAME_TAG.team]: teamId,
      [FRAME_TAG.label]: label,
    },
  };
}

function makeZone(
  id: string,
  frameId: string,
  zone: EvidenceZone,
  x: number,
  y: number,
  width = 400,
  height = 300,
): RawBoardElement {
  return {
    id,
    type: "rectangle",
    x,
    y,
    width,
    height,
    isDeleted: false,
    frameId,
    customData: { zone },
  };
}

function makeZoneLabel(id: string, frameId: string, x: number, y: number): RawBoardElement {
  return {
    id,
    type: "text",
    x,
    y,
    width: 180,
    height: 30,
    isDeleted: false,
    frameId,
    customData: { zoneLabel: true },
  };
}

function makeNote(
  id: string,
  frameId: string,
  x: number,
  y: number,
  opts: Partial<RawBoardElement> = {},
): RawBoardElement {
  return {
    id,
    type: "rectangle",
    x,
    y,
    width: 120,
    height: 80,
    isDeleted: false,
    frameId,
    ...opts,
  };
}

function makeArrow(
  id: string,
  fromId: string | null,
  toId: string | null,
  opts: Partial<RawBoardElement> = {},
): RawBoardElement {
  return {
    id,
    type: "arrow",
    x: 0,
    y: 0,
    width: 100,
    height: 20,
    isDeleted: false,
    startBinding: fromId ? { elementId: fromId } : null,
    endBinding: toId ? { elementId: toId } : null,
    ...opts,
  };
}

describe("readTeamBoard", () => {
  it("returns an empty result for empty, missing, or untagged boards", () => {
    const empty = readTeamBoard([], undefined, NOW);
    expect(empty.frame).toBeNull();
    expect(empty.lastEdited).toBeNull();
    expect(empty.editorsLast24h).toBe(0);
    expect(empty.columns).toEqual({ map: 0, target: 0, interview: 0, problem: 0, idea: 0, test: 0, pitch: 0 });
    expect(empty.changeWritten).toBe(false);
    expect(empty.prototypeWritten).toBe(false);
    for (const z of EVIDENCE_ZONES) {
      expect(empty.zones[z]).toEqual([]);
    }

    const plainFrameOnly: RawBoardElement[] = [
      { id: "f-plain", type: "frame", x: 0, y: 0, width: 1000, height: 800, isDeleted: false, customData: { project: "x" } },
      { id: "f-deleted", type: "frame", x: 0, y: 0, width: 1000, height: 800, isDeleted: true, customData: { [FRAME_TAG.team]: "t1" } },
    ];
    expect(readTeamBoard(plainFrameOnly, undefined, NOW).frame).toBeNull();
  });

  it("finds the team frame by FRAME_TAG.team or explicit frameId", () => {
    const f1 = makeFrame("frame-1", "team-1", "water-01", 0, 0);
    const f2 = makeFrame("frame-2", "team-2", "fire-02", 2500, 0);
    const z1 = makeZone("z-i1", "frame-1", "interview", 50, 50);
    const z2 = makeZone("z-i2", "frame-2", "interview", 2550, 50);
    const n1 = makeNote("n1", "frame-1", 100, 100);
    const n2 = makeNote("n2", "frame-2", 2600, 100);

    const first = readTeamBoard([f1, f2, z1, z2, n1, n2], undefined, NOW);
    expect(first.frame?.id).toBe("frame-1");
    expect(first.frame?.teamId).toBe("team-1");
    expect(first.frame?.label).toBe("water-01");
    expect(first.zones.interview.map((n) => n.id)).toEqual(["n1"]);

    const second = readTeamBoard([f1, f2, z1, z2, n1, n2], "frame-2", NOW);
    expect(second.frame?.id).toBe("frame-2");
    expect(second.frame?.teamId).toBe("team-2");
    expect(second.frame?.label).toBe("fire-02");
    expect(second.zones.interview.map((n) => n.id)).toEqual(["n2"]);

    expect(readTeamBoard([f1, f2], "missing-frame", NOW).frame).toBeNull();
  });

  it("assigns live notes by centre and excludes zones, labels, headers, bound text and deleted elements", () => {
    const frame = makeFrame("f1", "t1", "water-03");
    const interviewZone = makeZone("z-interview", "f1", "interview", 0, 0, 400, 300);
    const testZone = makeZone("z-test", "f1", "test", 450, 0, 400, 300);
    const problemZone = makeZone("z-problem", "f1", "problem", 900, 0, 400, 300);
    const pitchZone = makeZone("z-pitch", "f1", "pitch", 1350, 0, 400, 300);

    const elements: RawBoardElement[] = [
      frame,
      interviewZone,
      testZone,
      problemZone,
      pitchZone,
      makeZoneLabel("lbl-1", "f1", 20, 20),
      // Frame header should be excluded
      {
        id: "hdr-1",
        type: "text",
        x: 20,
        y: 20,
        width: 200,
        height: 40,
        isDeleted: false,
        frameId: "f1",
        customData: { [FRAME_TAG.header]: true },
      },
      // Live notes of each supported shape type
      makeNote("rect-note", "f1", 50, 50, { type: "rectangle" }),
      // Bound text inside rect-note must NOT be double-counted as a second note
      {
        id: "rect-note-text",
        type: "text",
        x: 55,
        y: 55,
        width: 100,
        height: 40,
        isDeleted: false,
        frameId: "f1",
        containerId: "rect-note",
      },
      makeNote("ellipse-note", "f1", 200, 50, { type: "ellipse" }),
      makeNote("diamond-note", "f1", 500, 50, { type: "diamond", customData: { card: "test", source: "tester" } }),
      makeNote("text-note", "f1", 950, 50, { type: "text" }),
      // Note straddling the edge of pitchZone whose centre (1360, 100) IS inside pitchZone (x: 1350..1750)
      makeNote("pitch-edge-in", "f1", 1300, 60, { width: 120, height: 80 }),
      // Note overlapping pitchZone whose centre (1340, 100) is outside every column: the nearest column (pitch) takes it
      makeNote("pitch-edge-out", "f1", 1280, 60, { width: 120, height: 80 }),
      // Deleted note inside interviewZone
      makeNote("deleted-note", "f1", 100, 100, { isDeleted: true }),
      // Freehand / image elements are not notes
      { id: "draw-1", type: "freedraw", x: 100, y: 100, width: 50, height: 50, isDeleted: false, frameId: "f1" },
      { id: "img-1", type: "image", x: 100, y: 100, width: 50, height: 50, isDeleted: false, frameId: "f1" },
    ];

    const res = readTeamBoard(elements, undefined, NOW);
    expect(res.zones.interview.map((n) => n.id)).toEqual(["rect-note", "ellipse-note"]);
    expect(res.zones.test.map((n) => n.id)).toEqual(["diamond-note"]);
    expect(res.zones.test[0]).toMatchObject({ card: "test", source: "tester" });
    expect(res.zones.problem.map((n) => n.id)).toEqual(["text-note"]);
    expect(res.zones.pitch.map((n) => n.id)).toEqual(["pitch-edge-in", "pitch-edge-out"]);
    expect(res.columns).toEqual({ map: 0, target: 0, interview: 2, problem: 1, idea: 0, test: 1, pitch: 2 });
  });

  it("reads a fresh board as empty, and counts starters once the team writes on them", () => {
    const TEAM = "0f8b7c1e-1111-4222-8333-444455556666";
    const fresh = buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: "owner", now: NOW }) as unknown as RawBoardElement[];
    const blank = readTeamBoard(fresh, undefined, NOW);
    expect(blank.frame?.label).toBe("water-03");
    expect(blank.columns).toEqual({ map: 0, target: 0, interview: 0, problem: 0, idea: 0, test: 0, pitch: 0 });
    expect(blank.prototypeWritten).toBe(false);
    expect(blank.changeWritten).toBe(false);

    // The team types into the first interview, the prototype and the before → after; a test note stays blank.
    const write = (id: string, extra: string) =>
      fresh.map((el) => (el.id === `${id}-t` ? { ...el, originalText: `${String(el.originalText)}\n${extra}`, text: "wrapped" } : el));
    let board = write(`elemental-${TEAM}-zone-interview-starter-0`, "แม่ค้าในตลาด");
    board = board.map((el) => (el.id === `elemental-${TEAM}-zone-test-starter-0-t` ? { ...el, originalText: "ต้นแบบที่ให้ลอง (ลิงก์หรือรูป): figma" } : el));
    board = board.map((el) => (el.id === `elemental-${TEAM}-zone-test-starter-1-t` ? { ...el, originalText: "ก่อนแก้: ปุ่มเล็ก\nหลังแก้: ปุ่มใหญ่" } : el));
    // A cleared starter is still nothing.
    board = board.map((el) => (el.id === `elemental-${TEAM}-zone-pitch-starter-0-t` ? { ...el, originalText: "  " } : el));
    // A note added without a template (a plain sticky) counts as it is.
    const pitch = fresh.find((el) => (el.customData as { zone?: string } | null)?.zone === "pitch") as { x: number; y: number };
    board.push(makeNote("plain", `elemental-${TEAM}`, pitch.x + 24, pitch.y + 96, { type: "rectangle" }));

    const read = readTeamBoard(board, undefined, NOW);
    expect(read.columns).toEqual({ map: 0, target: 0, interview: 1, problem: 0, idea: 0, test: 0, pitch: 1 });
    expect(read.zones.test.map((n) => n.starter)).toEqual(["prototype", "change"]);
    expect(read.prototypeWritten).toBe(true);
    expect(read.changeWritten).toBe(true);
  });

  it("tracks lastEdited and distinct updatedBy editors in the last 24h inside the frame only", () => {
    const frame = makeFrame("f1", "t1", "air-05", 0, 0, 1000, 1000);
    const zone = makeZone("z1", "f1", "target", 50, 50, 400, 300);

    const elements: RawBoardElement[] = [
      frame,
      zone,
      // Edited 2h ago by u1
      makeNote("n1", "f1", 100, 100, { updated: NOW - 2 * HOUR, customData: { updatedBy: "u1" } }),
      // Edited 5h ago by u1 again (same editor -> still 1)
      makeNote("n2", "f1", 200, 100, { updated: NOW - 5 * HOUR, customData: { updatedBy: "u1" } }),
      // Bound text on n2 edited 1h ago by u2 (should update lastEdited AND count u2)
      {
        id: "n2-text",
        type: "text",
        x: 205,
        y: 105,
        width: 100,
        height: 40,
        isDeleted: false,
        frameId: null,
        containerId: "n2",
        updated: NOW - 1 * HOUR,
        customData: { updatedBy: "u2" },
      },
      // Edited 25h ago by u3 (outside 24h window -> excluded from editorsLast24h)
      makeNote("n3", "f1", 300, 100, { updated: NOW - 25 * HOUR, customData: { updatedBy: "u3" } }),
      // Deleted note edited 10m ago by u4 (deleted -> excluded from both lastEdited and editorsLast24h)
      makeNote("n4", "f1", 100, 200, {
        isDeleted: true,
        updated: NOW - 10 * 60 * 1000,
        customData: { updatedBy: "u4" },
      }),
      // Live note OUTSIDE frame edited 5m ago by u5 (outside frame -> excluded from both)
      {
        id: "outside",
        type: "rectangle",
        x: 1500,
        y: 1500,
        width: 120,
        height: 80,
        isDeleted: false,
        frameId: null,
        updated: NOW - 5 * 60 * 1000,
        customData: { updatedBy: "u5" },
      },
      // Note in another frame edited 5m ago by u6 (other frame -> excluded from both)
      makeNote("other-frame-note", "f2", 100, 100, {
        updated: NOW - 5 * 60 * 1000,
        customData: { updatedBy: "u6" },
      }),
    ];

    const res = readTeamBoard(elements, undefined, NOW);
    expect(res.lastEdited).toBe(NOW - 1 * HOUR);
    expect(res.editorsLast24h).toBe(2);
  });

  it("returns null lastEdited when live elements inside the frame have no updated timestamp", () => {
    const frame = makeFrame("f1", "t1", "aether-01");
    const zone = makeZone("z1", "f1", "target", 50, 50);
    const note = makeNote("n1", "f1", 100, 100);

    const res = readTeamBoard([frame, zone, note], undefined, NOW);
    expect(res.lastEdited).toBeNull();
    expect(res.editorsLast24h).toBe(0);
  });
});
