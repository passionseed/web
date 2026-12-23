import { ELEMENT_ID } from "@/lib/shift-island/canvas-link";

import { type BoardElement, boxContents, elementsToOpen, hasCanvas, isStopFurniture, stopFrame, stopFrameId, teamPieces } from "./stopFrame";

const note = (id: string, x: number, y: number, extra: Partial<BoardElement> = {}): BoardElement => ({ id, type: "rectangle", x, y, width: 200, height: 200, version: 3, ...extra });
const merge = (board: BoardElement[], added: BoardElement[]) => [...board.filter((el) => !added.some((a) => a.id === el.id)), ...added];

test("the first open adds one box to the right of the team's work", () => {
  const board = [note("a", 0, 50), note("b", 900, 300)];
  const [frame, ...rest] = elementsToOpen(board, 3, "สถานี 3", false);
  expect(rest).toEqual([]);
  expect(frame).toMatchObject({ id: "shift-stop-3", type: "frame", x: 1300, y: 50, name: "สถานี 3" });
  expect(frame.id).toMatch(ELEMENT_ID);
});

test("opening again adds nothing", () => {
  const board = elementsToOpen([], 3, "สถานี 3", false);
  expect(elementsToOpen(board, 3, "สถานี 3", false)).toEqual([]);
});

test("the canvas is added once, inside a box that grew to hold it", () => {
  const board = elementsToOpen([], 3, "สถานี 3", false);
  const added = elementsToOpen(board, 3, "สถานี 3", true);
  const after = merge(board, added);
  const frame = stopFrame(after, 3)!;
  expect(frame.version).toBe(2);
  expect(hasCanvas(after, 3)).toBe(true);
  for (const el of added.slice(1)) {
    expect(el.x + el.width).toBeLessThanOrEqual(frame.x + frame.width);
    expect(el.y + el.height).toBeLessThanOrEqual(frame.y + frame.height);
  }
  expect(elementsToOpen(after, 3, "สถานี 3", true)).toEqual([]);
});

test("a deleted box comes back newer than the deleted copy", () => {
  const board: BoardElement[] = [{ ...elementsToOpen([], 3, "x", false)[0], isDeleted: true, version: 7 }];
  expect(elementsToOpen(board, 3, "x", false)[0].version).toBe(8);
});

test("the team's pieces are what is in or over the box, never the blank canvas", () => {
  const board = elementsToOpen([], 3, "x", true);
  const all = [...board, note("in", 200, 200), note("tagged", 5000, 0, { frameId: stopFrameId(3) }), note("far", 9000, 0), note("gone", 200, 200, { isDeleted: true })];
  expect(teamPieces(all, 3).map((el) => el.id)).toEqual(["in", "tagged"]);
  expect(boxContents(all, 3).length).toBe(2 + board.length - 1);
});

test("an untouched box and canvas hold nothing to send", () => {
  expect(elementsToOpen([], 3, "x", true).every(isStopFurniture)).toBe(true);
  expect(isStopFurniture(note("a", 0, 0))).toBe(false);
});
