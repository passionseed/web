import { ELEMENT_ID } from "@/lib/shift-island/canvas-link";

import { type BoardElement, canvasFocusId, canvasToAdd, hasCanvas, isBlankCanvas, teamWork } from "./stopCanvas";

const note = (id: string, x: number, y: number, extra: Partial<BoardElement> = {}): BoardElement => ({ id, type: "rectangle", x, y, width: 200, height: 200, version: 3, index: "a5", ...extra });

test("the canvas lands right of the team's work and covers none of it", () => {
  const added = canvasToAdd([note("a", 0, 50), note("b", 900, 300)], 3);
  expect(Math.min(...added.map((el) => el.x))).toBeGreaterThan(1100);
  expect(Math.min(...added.map((el) => el.y))).toBe(50);
  expect(added.some((el) => el.id === canvasFocusId(3))).toBe(true);
  expect(canvasFocusId(3)).toMatch(ELEMENT_ID);
});

test("every piece has its own layer, above what was there, so later drawings go on top", () => {
  const layers = canvasToAdd([note("a", 0, 0), note("odd", 0, 0, { index: "zz!" })], 3).map((el) => el.index as string);
  expect([...layers].sort((a, b) => (a < b ? -1 : 1))).toEqual(layers);
  expect(new Set(layers).size).toBe(layers.length);
  expect(layers[0] > "a5").toBe(true);
});

test("it is one free group: nothing locked, no frame", () => {
  const added = canvasToAdd([], 3) as (BoardElement & { locked: boolean; frameId: unknown; groupIds: string[] })[];
  expect(added.every((el) => !el.locked && el.frameId === null && el.type !== "frame")).toBe(true);
  expect(new Set(added.flatMap((el) => el.groupIds)).size).toBe(1);
});

test("it is added once, and comes back newer after the team deleted it", () => {
  const first = canvasToAdd([], 3);
  expect(hasCanvas(first, 3)).toBe(true);
  expect(canvasToAdd(first, 3)).toEqual([]);
  expect(canvasToAdd(first.map((el) => ({ ...el, isDeleted: true, version: 4 })), 3)[0].version).toBe(5);
});

test("a blank canvas is not the team's work", () => {
  const blank = canvasToAdd([], 3);
  expect(blank.every(isBlankCanvas)).toBe(true);
  expect(teamWork([...blank, note("mine", 0, 0), note("gone", 0, 0, { isDeleted: true })]).map((el) => el.id)).toEqual(["mine"]);
});
