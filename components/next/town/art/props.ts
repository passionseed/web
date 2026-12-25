import type { Team } from "@/lib/next/types";
import { GATE_Y, MIST_Y, canalX } from "./layout";
import { dither, noise, rect, type Ctx } from "./pen";

export const BOAT: Record<Team["boat"], readonly [string, string, string]> = {
  orange: ["#e8702a", "#a9481a", "#ffb067"],
  blue: ["#3f86a8", "#2a5d78", "#86c0d6"],
  green: ["#5d8f55", "#3f6640", "#a0c487"],
};

/** A small canal boat, 24 wide, with its waterline at y. */
export function drawBoat(ctx: Ctx, x: number, y: number, boat: Team["boat"], bob: number): void {
  const [hull, dark, light] = BOAT[boat];
  const top = y - 6 + bob;
  rect(ctx, x + 2, y + 1, 20, 1, "rgba(28, 62, 70, 0.55)");
  rect(ctx, x, top, 3, 1, light);
  rect(ctx, x + 21, top - 2, 3, 2, light);
  rect(ctx, x + 1, top + 1, 22, 2, light);
  rect(ctx, x + 2, top + 3, 20, 2, hull);
  rect(ctx, x + 4, top + 5, 16, 2, dark);
  rect(ctx, x + 6, top, 11, 1, dark);
  // The canopy
  rect(ctx, x + 6, top - 7, 12, 2, "#f3e6cb");
  rect(ctx, x + 6, top - 5, 12, 1, hull);
  rect(ctx, x + 7, top - 4, 1, 4, "#6b4d32");
  rect(ctx, x + 16, top - 4, 1, 4, "#6b4d32");
  rect(ctx, x + 20, top - 6, 1, 4, "#6b4d32");
  rect(ctx, x + 21, top - 6, 3, 2, hull);
}

/** The paper sign on a post: an owner's own words, too small to read here, so the page prints them beside it. */
export function drawSign(ctx: Ctx, x: number, y: number, sway: number): void {
  rect(ctx, x + 6, y - 4, 1, 8, "#5a422c");
  rect(ctx, x + sway, y - 14, 13, 11, "#6b4d32");
  rect(ctx, x + 1 + sway, y - 15, 11, 11, "#fbf3e0");
  rect(ctx, x + 3 + sway, y - 13, 7, 1, "#6a5f53");
  rect(ctx, x + 3 + sway, y - 11, 5, 1, "#6a5f53");
  rect(ctx, x + 3 + sway, y - 9, 6, 1, "#6a5f53");
}

/** The water gate. `open` goes from 0 to 1 while the doors lift. */
export function drawGate(ctx: Ctx, width: number, open: number, tick: number): void {
  const middle = canalX(width, GATE_Y);
  const lift = Math.round(open * 36);
  const left = middle - 25;
  // Doors behind the beam
  for (let i = 0; i < 2; i += 1) {
    const x = left + 1 + i * 25;
    rect(ctx, x, GATE_Y - 24 - lift, 24, 28, "#7a5a3c");
    for (let plank = 0; plank < 6; plank += 1) rect(ctx, x + plank * 4, GATE_Y - 24 - lift, 1, 28, "#5a412b");
    rect(ctx, x, GATE_Y - 18 - lift, 24, 2, "#4a4f55");
    rect(ctx, x, GATE_Y - 4 - lift, 24, 2, "#4a4f55");
  }
  if (open < 0.05) {
    for (let i = 0; i < 6; i += 1) if ((tick + i * 3) % 5) rect(ctx, left + 5 + i * 8, GATE_Y + 4, 2, 1 + ((tick + i) % 3), "#a9d3cc");
  } else {
    for (let i = 0; i < 26; i += 1) {
      const foam = noise(i * 3, tick * 2 + i, 5, 9);
      if (foam > 0.45) rect(ctx, left + i * 2, GATE_Y + 2 + Math.round(foam * 14 * Math.min(1, 1.4 - open * 0.7)), 2, 1, "#e0f3f0");
    }
  }
  // Posts and the beam with its wheel
  for (const x of [left - 9, left + 50]) {
    rect(ctx, x, GATE_Y - 56, 10, 64, "#b7ab97");
    rect(ctx, x, GATE_Y - 56, 2, 64, "#d8ccb4");
    rect(ctx, x + 8, GATE_Y - 56, 2, 64, "#8c8171");
    rect(ctx, x - 1, GATE_Y - 58, 12, 3, "#d8ccb4");
    rect(ctx, x + 1, GATE_Y - 12, 8, 1, "#8c8171");
    rect(ctx, x - 1, GATE_Y + 6, 12, 3, "#8c8171");
  }
  rect(ctx, left - 2, GATE_Y - 41, 54, 5, "#8a5f3c");
  rect(ctx, left - 2, GATE_Y - 41, 54, 1, "#b98a5e");
  rect(ctx, left - 2, GATE_Y - 36, 54, 1, "#4a3626");
  const turn = Math.round(open * 12) % 4;
  rect(ctx, middle - 3, GATE_Y - 47, 7, 7, "#4a4f55");
  rect(ctx, middle - 1, GATE_Y - 45, 3, 3, "#b7ab97");
  rect(ctx, turn % 2 ? middle : middle - 4, turn % 2 ? GATE_Y - 48 : GATE_Y - 44, turn % 2 ? 1 : 9, turn % 2 ? 9 : 1, "#d8ccb4");
}

let mist: { key: string; canvas: HTMLCanvasElement } | undefined;

/** Mist over what isn't open yet. It drifts slowly, so it's drawn again only every few ticks. */
export function drawMist(ctx: Ctx, width: number, open: number, tick: number): void {
  if (open >= 1) return;
  const key = `${width}|${open > 0 ? open.toFixed(2) : tick >> 2}`;
  if (mist?.key !== key) {
    const canvas = mist?.canvas ?? document.createElement("canvas");
    canvas.width = width;
    canvas.height = MIST_Y + 14;
    paintMist(canvas.getContext("2d")!, width, open, tick);
    mist = { key, canvas };
  }
  ctx.drawImage(mist.canvas, 0, 0);
}

/** It thins from the canal outward as the gate lifts. */
function paintMist(ctx: Ctx, width: number, open: number, tick: number): void {
  for (let y = 0; y < MIST_Y + 14; y += 1) {
    const depth = Math.min(1, (MIST_Y + 14 - y) / 60);
    for (let x = 0; x < width; x += 1) {
      const drift = noise(x + tick * 0.5, y * 1.8, 34, 14) * 0.65 + noise(x - tick * 0.3, y * 1.6, 13, 15) * 0.35;
      const away = Math.abs(x - canalX(width, y)) / width;
      const amount = depth * (0.52 + drift * 0.62) - open * (1.6 - away * 1.1);
      if (!dither(x, y, amount)) continue;
      const bright = drift * 1.5 - 0.35 + depth * 0.12;
      rect(ctx, x, y, 1, 1, dither(x + 1, y + 2, bright) ? "#f3f1ee" : dither(x, y + 1, bright + 0.55) ? "#d9dbe0" : "#bcc4cf");
    }
  }
}

/** Steam or smoke: a few pixels that climb and thin out. */
export function drawSteam(ctx: Ctx, x: number, y: number, tick: number): void {
  for (let i = 0; i < 5; i += 1) {
    const age = (tick + i * 4) % 20;
    if (age > 15) continue;
    rect(ctx, x + Math.round(Math.sin((age + i * 5) / 3) * 2), y - age, age > 9 ? 1 : 2, 1, "rgba(255, 250, 238, 0.75)");
  }
}
