import type { Stroke } from "../types";

/** Small helpers that draw like a quick pen, for the sample sketches. The frame is 300 x 220. */
const wobble = (n: number) => ((n * 37) % 5) - 2;

export function line(...points: number[]): Stroke {
  return { width: 4, points: points.map((value, index) => Math.round(value + wobble(index + points[0]))) };
}
export function box(x: number, y: number, w: number, h: number): Stroke {
  return line(x, y, x + w / 2, y - 1, x + w, y, x + w + 1, y + h / 2, x + w, y + h, x + w / 2, y + h + 1, x, y + h, x - 1, y + h / 2, x, y - 2);
}
export function circle(cx: number, cy: number, r: number): Stroke {
  const points: number[] = [];
  for (let step = 0; step <= 14; step += 1) {
    const angle = (step / 14) * Math.PI * 2 - 1;
    points.push(Math.round(cx + Math.cos(angle) * r), Math.round(cy + Math.sin(angle) * r));
  }
  return { width: 4, points };
}
/** A row of handwriting. */
export function scribble(x: number, y: number, w: number): Stroke {
  const points: number[] = [];
  for (let at = 0; at <= w; at += 7) points.push(Math.round(x + at), Math.round(y + (at % 14 ? -4 : 3)));
  return { width: 3, points };
}

/** Two ready drawings for the "fill in a sample" button: one screen with a list, one paper by the till. */
export const SAMPLE_SKETCHES: { label: string; strokes: Stroke[]; form: "screen" | "paper" }[] = [
  {
    label: "จอเดียว เรียงตามคิว",
    form: "screen",
    strokes: [
      box(70, 18, 160, 184), scribble(92, 42, 110),
      box(86, 62, 128, 32), circle(104, 78, 8), scribble(122, 79, 74),
      box(86, 104, 128, 32), circle(104, 120, 8), scribble(122, 121, 60),
      box(86, 146, 128, 32), circle(104, 162, 8), scribble(122, 163, 68),
    ],
  },
  {
    label: "กระดาษหนีบ แยกตามโต๊ะ",
    form: "paper",
    strokes: [
      line(20, 50, 90, 44, 160, 50, 230, 44, 282, 50),
      box(40, 58, 56, 90), scribble(48, 80, 38), scribble(48, 100, 30),
      box(122, 58, 56, 90), scribble(130, 80, 38), scribble(130, 100, 38), scribble(130, 120, 22),
      box(204, 58, 56, 90), scribble(212, 80, 30),
      circle(68, 172, 14), circle(150, 172, 14), circle(232, 172, 14),
    ],
  },
];
