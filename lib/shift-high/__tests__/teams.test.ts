import {
  ANSWER_MAX_ELEMENTS,
  answerFileIds,
  answerTarget,
  answerText,
  boardIdFrom,
  centerOf,
  checkAnswer,
  cleanLine,
  cleanNote,
  finished,
  insidePolygon,
  isInviteToken,
  lassoPick,
  latestAnswer,
  mapTeamOf,
  type LassoElement,
} from "../teams";

const BOARD = "0f8fad5b-d9cb-469f-a165-70867728950e";

const box = (id: string, x: number, y: number, extra: Partial<LassoElement> = {}): LassoElement => ({
  id,
  x,
  y,
  width: 20,
  height: 20,
  ...extra,
});

/** A square loop from (0,0) to (100,100). */
const LOOP = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
];

describe("boardIdFrom", () => {
  it("reads the id from a pasted board link, with or without the site", () => {
    expect(boardIdFrom(`https://www.passionseed.org/whiteboard/${BOARD}`)).toBe(BOARD);
    expect(boardIdFrom(`passionseed.org/whiteboard/${BOARD.toUpperCase()}?focus=abc`)).toBe(BOARD);
    expect(boardIdFrom(`  ${BOARD}  `)).toBe(BOARD);
  });

  it("refuses share links and anything else", () => {
    expect(boardIdFrom("https://www.passionseed.org/whiteboard/join/0123456789abcdef0123456789abcdef")).toBeNull();
    expect(boardIdFrom("https://example.com/")).toBeNull();
    expect(boardIdFrom(42)).toBeNull();
  });
});

describe("cleanLine and cleanNote", () => {
  it("folds spaces in a line and refuses empty or long text", () => {
    expect(cleanLine("  ทีม   ยาน  ", 60)).toBe("ทีม ยาน");
    expect(cleanLine("   ", 60)).toBeNull();
    expect(cleanLine("x".repeat(61), 60)).toBeNull();
  });

  it("keeps a note's line breaks but no more than one empty line", () => {
    expect(cleanNote("ข้อแรก\r\n\n\n\nข้อสอง  ", 100)).toBe("ข้อแรก\n\nข้อสอง");
  });
});

describe("isInviteToken", () => {
  it("accepts 32 lowercase hex characters only", () => {
    expect(isInviteToken("0123456789abcdef0123456789abcdef")).toBe(true);
    expect(isInviteToken("0123456789ABCDEF0123456789abcdef")).toBe(false);
    expect(isInviteToken("../../etc")).toBe(false);
  });
});

describe("lasso", () => {
  it("tells inside from outside", () => {
    expect(insidePolygon({ x: 50, y: 50 }, LOOP)).toBe(true);
    expect(insidePolygon({ x: 150, y: 50 }, LOOP)).toBe(false);
  });

  it("uses a stroke's points for its middle, since its width can be 0", () => {
    const stroke = { ...box("s", 200, 200), width: 0, height: 0, points: [[0, 0], [40, 20]] as [number, number][] };
    expect(centerOf(stroke)).toEqual({ x: 220, y: 210 });
  });

  it("catches what is inside the loop and skips what is outside or deleted", () => {
    const picked = lassoPick([box("in", 10, 10), box("out", 300, 300), box("gone", 20, 20, { isDeleted: true })], LOOP);
    expect([...picked]).toEqual(["in"]);
  });

  it("brings a note's words, the rest of its group and a frame's contents along", () => {
    const elements = [
      box("note", 10, 10, { boundElements: [{ id: "words", type: "text" }] }),
      box("words", 500, 500, { containerId: "note" }),
      box("a", 30, 30, { groupIds: ["g"] }),
      box("b", 400, 400, { groupIds: ["g"] }),
      box("frame", 40, 40),
      box("inFrame", 600, 600, { frameId: "frame" }),
      box("stranger", 700, 700),
    ];
    expect([...lassoPick(elements, LOOP)].sort()).toEqual(["a", "b", "frame", "inFrame", "note", "words"]);
  });

  it("takes a word's note along when only the word is caught", () => {
    const elements = [box("note", 500, 500), box("words", 10, 10, { containerId: "note" })];
    expect([...lassoPick(elements, LOOP)].sort()).toEqual(["note", "words"]);
  });

  it("needs a real loop", () => {
    expect(lassoPick([box("in", 10, 10)], LOOP.slice(0, 2)).size).toBe(0);
  });
});

describe("checkAnswer", () => {
  it("accepts elements with an id and a type, leaving deleted ones out", () => {
    const result = checkAnswer([
      { id: "a", type: "text", text: "ปัญหา" },
      { id: "b", type: "rectangle", isDeleted: true },
    ]);
    expect(result).toEqual({ ok: true, elements: [{ id: "a", type: "text", text: "ปัญหา" }] });
  });

  it("refuses an empty, malformed or oversized answer", () => {
    expect(checkAnswer([]).ok).toBe(false);
    expect(checkAnswer("nope").ok).toBe(false);
    expect(checkAnswer([{ id: 1, type: "text" }]).ok).toBe(false);
    expect(checkAnswer([{ id: "a", type: "rectangle", isDeleted: true }]).ok).toBe(false);
    const many = Array.from({ length: ANSWER_MAX_ELEMENTS + 1 }, (_, i) => ({ id: `e${i}`, type: "text" }));
    expect(checkAnswer(many).ok).toBe(false);
    expect(checkAnswer([{ id: "a", type: "text", text: "x".repeat(1_600_000) }]).ok).toBe(false);
  });
});

describe("answer contents", () => {
  const answer = [
    { id: "2", type: "text", text: "คนที่เจอ", x: 0, y: 50 },
    { id: "1", type: "text", text: "ปัญหา:  นอนไม่พอ", x: 0, y: 10 },
    { id: "3", type: "image", fileId: "f1" },
    { id: "4", type: "image", fileId: "f1" },
    { id: "5", type: "rectangle" },
  ];

  it("lists each picture once", () => {
    expect(answerFileIds(answer)).toEqual(["f1"]);
  });

  it("reads the words top to bottom", () => {
    expect(answerText(answer)).toBe("ปัญหา: นอนไม่พอ · คนที่เจอ");
    expect(answerText(answer, 10)).toHaveLength(10);
  });
});

describe("team status", () => {
  const at = (iso: string, status: "pending" | "approved" | "returned" | "withdrawn", station = 1) => ({
    submittedAt: iso,
    status,
    station,
  });

  it("shows the newest answer that was not replaced", () => {
    expect(latestAnswer([at("2027-01-04T10:00:00Z", "returned"), at("2027-01-04T11:00:00Z", "withdrawn")])?.status).toBe("returned");
    expect(latestAnswer([])).toBeNull();
  });

  it("is finished only when the last station's answer was approved", () => {
    expect(finished({ station: 12 }, at("2027-02-01T00:00:00Z", "approved", 12))).toBe(true);
    expect(finished({ station: 12 }, at("2027-02-01T00:00:00Z", "approved", 11))).toBe(false);
    expect(finished({ station: 5 }, null)).toBe(false);
  });

  it("gives the map the team's station and black-hole flag", () => {
    expect(mapTeamOf({ name: "ยาน", station: 3, dangerSince: "2027-01-05T00:00:00Z", whiteboardId: null })).toEqual({
      name: "ยาน",
      station: 3,
      danger: true,
      boardId: null,
      shipSeed: 0,
    });
    expect(mapTeamOf(null)).toBeNull();
  });
});

describe("answerTarget (work ahead)", () => {
  it("works on the ship's station until its answer waits", () => {
    expect(answerTarget({ station: 2, current: null })).toEqual({ target: 2, ahead: false });
    expect(answerTarget({ station: 2, current: { status: "approved" } })).toEqual({ target: 2, ahead: false });
  });

  it("moves one station ahead while the answer waits for a mentor", () => {
    expect(answerTarget({ station: 2, current: { status: "pending" } })).toEqual({ target: 3, ahead: true });
  });

  it("puts an answer that was sent back first", () => {
    expect(answerTarget({ station: 2, current: { status: "returned" } })).toEqual({ target: 2, ahead: false });
  });

  it("has nowhere ahead at the last station", () => {
    expect(answerTarget({ station: 12, current: { status: "pending" } })).toEqual({ target: 12, ahead: false });
  });
});
