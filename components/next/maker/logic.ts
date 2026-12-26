import type { Project, Request, Stage, Stroke, World } from "@/lib/next/types";
import { nickOf, problemOf, trialDay, trialIsOver } from "@/lib/next/world/select";

/** The same caps the shareSketches action applies, so nothing drawn is cut off later. */
export const MAX_STROKES = 60;
export const MAX_VALUES = 400;
export const FRAME = { width: 300, height: 220 } as const;

const clamp = (value: number, max: number) => Math.round(Math.min(max, Math.max(0, value)));

/** A screen point as a point inside the 300 x 220 frame. */
export function toFrame(x: number, y: number, box: { left: number; top: number; width: number; height: number }): [number, number] {
  return [
    clamp(((x - box.left) / (box.width || 1)) * FRAME.width, FRAME.width),
    clamp(((y - box.top) / (box.height || 1)) * FRAME.height, FRAME.height),
  ];
}

/** Adds a point unless the line is full or the finger barely moved. */
export function addPoint(points: number[], x: number, y: number): number[] {
  if (points.length >= MAX_VALUES) return points;
  if (points.length && Math.hypot(x - points[points.length - 2], y - points[points.length - 1]) < 2) return points;
  return [...points, x, y];
}

export function addStroke(strokes: Stroke[], stroke: Stroke): Stroke[] {
  return stroke.points.length && strokes.length < MAX_STROKES ? [...strokes, stroke] : strokes;
}

/** A smooth line: curves pass between the points instead of bending sharply at each one. */
export function strokePath(points: number[]): string {
  if (points.length < 2) return "";
  const [x, y] = points;
  // A tap is a dot: a line with no length still draws with round caps.
  if (points.length < 4) return `M${x} ${y}l0.01 0`;
  let path = `M${x} ${y}`;
  for (let at = 2; at + 3 < points.length; at += 2) {
    const [cx, cy, nx, ny] = points.slice(at, at + 4);
    path += `Q${cx} ${cy} ${(cx + nx) / 2} ${(cy + ny) / 2}`;
  }
  const end = points.length - (points.length % 2);
  return `${path}L${points[end - 2]} ${points[end - 1]}`;
}

/** A sketch nobody named is just "the first one" or "the second one". */
export const nameOf = (label: string, index: number): string => label.trim() || `แบบที่ ${index + 1}`;

/** Why two sketches can't be sent yet, or "" when they can. */
export function stillToDraw(two: { strokes: Stroke[] }[]): string {
  const empty = two.flatMap((item, index) => (item.strokes.length ? [] : [index + 1]));
  return empty.length ? `ยังไม่ได้วาดแบบที่ ${empty.join(" กับ ")}` : "";
}

/** Who is picked to begin with: me and one teammate, because nobody goes alone. */
export function startingPair(members: string[], meId?: string): string[] {
  return [...members.filter((id) => id === meId), ...members.filter((id) => id !== meId)].slice(0, 2);
}

/** A second tap this soon is the same thing seen once. */
export const SAME_TAP_MS = 600;

/** One tap, or one undo. */
export const tally = (count: number, by: 1 | -1): number => Math.min(500, Math.max(0, count + by));

/** How long a visit lasts. */
export const VISIT_MINUTES = 20;

/** In the preview one real second stands for one minute. */
export const minutesFrom = (seconds: number): number => Math.min(240, Math.max(1, seconds));

export type MakerStep = "talk" | "visit" | "sketch" | "build" | "fixing";

/** The stages where the maker has a job. Everywhere else someone else has it. */
export function makerStep(stage: Stage): MakerStep | undefined {
  return stage === "talk" || stage === "visit" || stage === "sketch" || stage === "build" || stage === "fixing" ? stage : undefined;
}

/** Who has the project now, and what they'll do. */
export function theirTurn(world: World, project: Project, stage: Stage): string {
  const owner = nickOf(world, problemOf(world, project.problemId)?.ownerId);
  switch (stage) {
    case "checking": return `ทีมเขียนเองบางคำ พี่แนนอ่านก่อน แล้วจะส่งต่อให้${owner}`;
    case "choosing": return `${owner}กำลังดูสองแบบ แล้วจะตัดออกหนึ่งแบบ`;
    case "agree": return `ส่งถึง${owner}แล้ว เดี๋ยว${owner}บอกว่าจะลองกี่วัน`;
    case "trying": {
      if (trialIsOver(world, project)) return `ลองครบแล้ว ${owner}กำลังจะบอกว่าใช้ต่อ ขอแก้ หรือหยุด`;
      const day = trialDay(world, project);
      return day ? `${owner}กำลังลองใช้จริง วันนี้วันที่ ${day}` : `${owner}จะเริ่มลองใช้เร็ว ๆ นี้`;
    }
    case "kept": return `${owner}ใช้ต่อแล้ว`;
    case "stopped": return "เรื่องนี้หยุดไว้แล้ว";
    default: return "ตาทีมแล้ว";
  }
}

/** Who has a sent request, and what they'll do. */
export function requestTurn(world: World, request: Request, checker: string): string {
  const owner = nickOf(world, problemOf(world, request.problemId)?.ownerId);
  if (request.state === "withPartner") return `${owner}กำลังอ่านคำขอของทีม เดี๋ยวจะตอบกลับมา`;
  if (request.state === "held") return `${checker}ฝากแก้นิดหนึ่งก่อนส่งให้${owner}`;
  return `${checker}กำลังอ่านคำขออยู่ ถ้าผ่านจะส่งต่อให้${owner}`;
}
