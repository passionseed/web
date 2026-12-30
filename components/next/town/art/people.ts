import type { Look } from "@/lib/next/types";

/** [x, y, w, h, fill] in art pixels. */
export type Rect = readonly [number, number, number, number, string];

/** The face used beside names: 12 x 12. */
export const FACE = 12;
const EYE = "#241a17";

const HAIR: Record<Look["hair"], readonly (readonly [number, number, number, number])[]> = {
  short: [[3, 1, 6, 2], [2, 2, 1, 3], [9, 2, 1, 3], [3, 3, 3, 1]],
  bob: [[3, 1, 6, 2], [2, 2, 1, 6], [9, 2, 1, 6], [3, 3, 6, 1]],
  long: [[3, 1, 6, 2], [2, 2, 1, 9], [9, 2, 1, 9], [3, 3, 2, 1], [7, 3, 2, 1]],
  bun: [[5, 0, 2, 1], [3, 1, 6, 2], [2, 2, 1, 3], [9, 2, 1, 3]],
  cap: [[3, 1, 6, 2], [2, 2, 1, 1], [9, 2, 1, 1], [2, 3, 9, 1]],
  curly: [[3, 0, 2, 1], [6, 0, 2, 1], [2, 1, 8, 2], [1, 2, 2, 4], [9, 2, 2, 4], [3, 3, 1, 1], [8, 3, 1, 1]],
};

export function faceRects(look: Look): Rect[] {
  return [
    [2, 10, 8, 2, look.top],
    [5, 9, 2, 1, look.skin],
    [3, 3, 6, 6, look.skin],
    ...HAIR[look.hair].map((part): Rect => [...part, look.hairColor]),
    [4, 6, 1, 1, EYE],
    [7, 6, 1, 1, EYE],
  ];
}

/** The same person standing in the town, 7 x 13, feet at the bottom. */
export const BODY_W = 7;
export const BODY_H = 13;
export function bodyRects(look: Look, step = 0): Rect[] {
  const tall = look.hair === "long" ? 6 : look.hair === "bob" ? 4 : 2;
  const rects: Rect[] = [
    [2, 11, 1, 2 - (step === 1 ? 1 : 0), "#3a2f35"],
    [4, 11, 1, 2 - (step === 2 ? 1 : 0), "#3a2f35"],
    [1, 6, 5, 5, look.top],
    [0, 7, 1, 3, look.skin],
    [6, 7, 1, 3, look.skin],
    [1, 1, 5, 5, look.skin],
    [1, 0, 5, 2, look.hairColor],
    [0, 1, 1, tall, look.hairColor],
    [6, 1, 1, tall, look.hairColor],
    [2, 3, 1, 1, EYE],
    [4, 3, 1, 1, EYE],
  ];
  if (look.hair === "bun") rects.push([3, -2, 2, 2, look.hairColor]);
  if (look.hair === "cap") rects.push([1, 2, 6, 1, look.hairColor]);
  if (look.hair === "curly") rects.push([0, 0, 7, 2, look.hairColor]);
  return rects;
}
