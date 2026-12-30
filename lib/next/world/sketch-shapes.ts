import type { Stroke, ToolKind } from "../types";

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

const dayGrid = (rows: number): Stroke[] => [
  box(40, 28, 220, 164), line(120, 28, 120, 192), line(148, 28, 148, 192), line(176, 28, 176, 192), line(204, 28, 204, 192), line(232, 28, 232, 192),
  ...Array.from({ length: rows }, (_, row) => scribble(50, 62 + row * 40, 56)),
  ...Array.from({ length: rows - 1 }, (_, row) => line(40, 80 + row * 40, 150, 80 + row * 40, 260, 80 + row * 40)),
];
const tick = (x: number, y: number): Stroke => line(x, y, x + 6, y + 8, x + 18, y - 10);

/** One screen idea and one paper idea for each kind of thing a team can make. */
const IDEAS: Record<ToolKind, { screen: Stroke[]; paper: Stroke[] }> = {
  board: { screen: SAMPLE_SKETCHES[0].strokes, paper: SAMPLE_SKETCHES[1].strokes },
  answers: {
    screen: [box(84, 14, 132, 192), box(98, 34, 104, 34), scribble(108, 54, 76), box(98, 80, 104, 34), scribble(108, 100, 62), box(98, 126, 104, 60), scribble(108, 148, 78), scribble(108, 168, 54)],
    paper: [box(60, 20, 180, 150), scribble(82, 48, 130), line(76, 66, 150, 64, 224, 66), scribble(82, 92, 118), scribble(82, 116, 132), scribble(82, 140, 90), line(110, 170, 96, 206), line(190, 170, 204, 206)],
  },
  counter: {
    screen: [box(84, 14, 132, 192), scribble(98, 44, 56), circle(190, 40, 13), line(184, 40, 196, 40), line(190, 34, 190, 46), scribble(98, 96, 48), circle(190, 92, 13), line(184, 92, 196, 92), line(190, 86, 190, 98), scribble(98, 148, 60), circle(190, 144, 13), line(184, 144, 196, 144), line(190, 138, 190, 150)],
    paper: [...dayGrid(4), line(128, 50, 128, 66), line(134, 50, 134, 66), line(140, 50, 140, 66), line(156, 90, 156, 106), line(162, 90, 162, 106), line(184, 130, 184, 146)],
  },
  rounds: {
    screen: [box(84, 14, 132, 192), box(98, 36, 22, 22), tick(101, 48), scribble(130, 50, 66), box(98, 84, 22, 22), tick(101, 96), scribble(130, 98, 54), box(98, 132, 22, 22), scribble(130, 146, 62)],
    paper: [...dayGrid(4), tick(126, 56), tick(154, 56), tick(126, 96), tick(126, 136)],
  },
};

const NAMES: Record<ToolKind, readonly [string, string]> = {
  board: ["จอเดียว เรียงตามคิว", "ใบเล็ก หนีบเรียงตามคิว"],
  answers: ["กดคำถาม เห็นคำตอบ", "แผ่นใหญ่ ติดตรงที่คนถาม"],
  counter: ["กดบวกลบบนจอ", "ตารางขีดนับทั้งอาทิตย์"],
  rounds: ["ติ๊กบนจอ", "ตารางติ๊กทั้งอาทิตย์"],
};

/** The sample drawings for a problem: the names come from its guide, the pictures from what it would become. */
export function sampleSketches(guide: { tool: { kind: ToolKind }; sketches?: readonly [string, string] }): { label: string; strokes: Stroke[]; form: "screen" | "paper" }[] {
  const idea = IDEAS[guide.tool.kind];
  const names = guide.sketches ?? NAMES[guide.tool.kind];
  return [
    { label: names[0], form: "screen", strokes: idea.screen },
    { label: names[1], form: "paper", strokes: idea.paper },
  ];
}
