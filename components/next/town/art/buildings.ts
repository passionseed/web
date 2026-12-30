import type { PlaceKind } from "@/lib/next/types";
import { dither, hash, rect, shadow, type Ctx } from "./pen";

/** What the world says about a building right now. */
export interface BuildingState {
  /** Half-closed shutters and a paper sign: someone here needs something. */
  asking: boolean;
  /** Something a team made is in daily use here. */
  kept: boolean;
  /** Tried here and stopped. */
  stopped: boolean;
}

/** Windows that light up after dark: x, y, w, h from the building's corner on the ground (y goes up as minus). */
export type Pane = readonly [number, number, number, number];
export const PANES: Record<PlaceKind, readonly Pane[]> = {
  noodles: [[6, -41, 8, 6], [24, -41, 8, 6], [42, -41, 8, 6], [5, -19, 46, 9]],
  foodboat: [[13, -23, 3, 4], [40, -23, 3, 4]],
  laundry: [[8, -42, 10, 7], [37, -42, 10, 7], [6, -19, 26, 11]],
  school: [[5, -20, 7, 9], [15, -20, 7, 9], [36, -20, 7, 9], [46, -20, 7, 9]],
  clinic: [[6, -21, 14, 11], [37, -21, 13, 9]],
  farm: [[6, -16, 7, 6]],
  pier: [[12, -20, 3, 4], [40, -20, 3, 4]],
  market: [[7, -13, 9, 3], [25, -13, 9, 3], [43, -13, 9, 3]],
  workshop: [[13, -25, 30, 22]],
  home: [[9, -30, 8, 8], [38, -30, 8, 8]],
  sala: [[17, -24, 3, 4], [27, -24, 3, 4], [37, -24, 3, 4]],
};

/** A pitched roof seen from the front and a little above. */
function roof(ctx: Ctx, x: number, y: number, w: number, h: number, colors: readonly [string, string, string], tin = false): void {
  for (let row = 0; row < h; row += 1) {
    const inset = Math.max(0, Math.round((h - row - 1) * 0.5));
    for (let col = inset; col < w - inset; col += 1) {
      const line = tin ? col % 4 === 0 : (row % 3 === 2 && (col + row) % 5 !== 0) || (row % 3 !== 2 && (col + Math.floor(row / 3) * 3) % 6 === 0);
      rect(ctx, x + col, y + row, 1, 1, row === 0 ? colors[2] : line ? colors[1] : dither(x + col, y + row, 0.5 - row / h) ? colors[2] : colors[0]);
    }
  }
  rect(ctx, x, y + h, w, 1, "#3d3030");
}

function wall(ctx: Ctx, x: number, y: number, w: number, h: number, base: string, dark: string): void {
  rect(ctx, x, y, w, h, base);
  for (let py = 0; py < h; py += 1) for (let px = 0; px < 5; px += 1) if (dither(x + px, y + py, 0.7 - px / 6)) rect(ctx, x + px, y + py, 1, 1, dark);
  rect(ctx, x, y + h - 1, w, 1, dark);
  for (let i = 0; i < 6; i += 1) rect(ctx, x + Math.floor(hash(x, i, 5) * (w - 3)), y + Math.floor(hash(y, i, 6) * h), 2, 1, dark);
}

function windowAt(ctx: Ctx, x: number, y: number, w: number, h: number, frame = "#f0e4cc", glass = "#4a6470"): void {
  rect(ctx, x - 1, y - 1, w + 2, h + 2, frame);
  rect(ctx, x, y, w, h, glass);
  rect(ctx, x + 1, y + 1, 2, 1, "#8fb0b5");
  rect(ctx, x + (w >> 1), y, 1, h, frame);
}

function awning(ctx: Ctx, x: number, y: number, w: number, a: string, b: string): void {
  for (let col = 0; col < w; col += 1) {
    const fill = Math.floor(col / 4) % 2 ? b : a;
    rect(ctx, x + col, y, 1, 5, fill);
    rect(ctx, x + col, y + 5, 1, col % 4 === 0 || col % 4 === 3 ? 1 : 2, fill);
  }
  rect(ctx, x, y, w, 1, "#fff3dc");
  rect(ctx, x, y + 7, w, 1, "rgba(30,22,24,0.35)");
}

function shutter(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  for (let row = 0; row < h; row += 1) rect(ctx, x, y + row, w, 1, row % 3 === 0 ? "#8b9097" : row % 3 === 1 ? "#b9bdc0" : "#a5aaae");
  rect(ctx, x, y + h, w, 1, "#5b5f66");
}

function crate(ctx: Ctx, x: number, y: number, fill: string): void {
  rect(ctx, x, y - 5, 7, 5, "#a37b4d");
  rect(ctx, x, y - 3, 7, 1, "#7c5a36");
  rect(ctx, x + 1, y - 7, 5, 2, fill);
}

const DRAW: Record<PlaceKind, (ctx: Ctx, x: number, y: number, state: BuildingState) => void> = {
  noodles(ctx, x, y, state) {
    wall(ctx, x + 2, y - 46, 52, 46, "#e8c793", "#c99f68");
    roof(ctx, x, y - 57, 56, 11, ["#a4523c", "#84402f", "#c06f50"], true);
    for (const wx of [6, 24, 42]) windowAt(ctx, x + wx, y - 41, 8, 6);
    rect(ctx, x + 4, y - 24, 48, 24, "#33252a");
    // The kitchen: shelves, bowls, a counter
    rect(ctx, x + 6, y - 17, 44, 1, "#6b4b3c");
    for (let i = 0; i < 9; i += 1) rect(ctx, x + 8 + i * 5, y - 19, 3, 2, i % 3 ? "#f4ead6" : "#7fb0ac");
    if (state.asking) shutter(ctx, x + 4, y - 24, 48, 11);
    rect(ctx, x + 6, y - 8, 30, 8, "#b8bec0");
    rect(ctx, x + 6, y - 8, 30, 1, "#e9eded");
    rect(ctx, x + 6, y - 4, 30, 1, "#8b9194");
    rect(ctx, x + 10, y - 13, 9, 5, "#8d9497");
    rect(ctx, x + 10, y - 13, 9, 1, "#dfe5e6");
    rect(ctx, x + 23, y - 11, 8, 3, "#8d9497");
    awning(ctx, x + 2, y - 30, 52, "#b8433c", "#f3e6cb");
    // The sign: a bowl with chopsticks
    rect(ctx, x + 20, y - 64, 18, 9, "#f3e6cb");
    rect(ctx, x + 24, y - 60, 10, 1, "#b8433c");
    rect(ctx, x + 25, y - 59, 8, 2, "#b8433c");
    rect(ctx, x + 27, y - 57, 4, 1, "#b8433c");
    rect(ctx, x + 30, y - 63, 1, 3, "#6b4b3c");
    rect(ctx, x + 32, y - 63, 1, 3, "#6b4b3c");
    // A table and stools outside
    rect(ctx, x + 38, y + 1, 14, 2, "#d8dcdc");
    rect(ctx, x + 44, y + 3, 2, 4, "#8b9194");
    rect(ctx, x + 36, y + 4, 4, 3, "#b8433c");
    rect(ctx, x + 50, y + 4, 4, 3, "#b8433c");
  },
  foodboat(ctx, x, y) {
    // The hull
    rect(ctx, x + 3, y + 4, 50, 1, "rgba(28, 62, 70, 0.5)");
    rect(ctx, x, y - 8, 56, 3, "#e9c07a");
    rect(ctx, x + 2, y - 5, 52, 4, "#8a4a35");
    rect(ctx, x + 5, y - 1, 46, 3, "#6e3828");
    rect(ctx, x + 9, y + 2, 38, 2, "#54291f");
    rect(ctx, x - 3, y - 11, 5, 3, "#e9c07a");
    rect(ctx, x + 54, y - 11, 5, 3, "#e9c07a");
    // Pots and trays of curry
    for (const [px, lid] of [[8, "#d9553c"], [17, "#e0a63f"], [36, "#7fae5a"], [45, "#c8583f"]] as const) {
      rect(ctx, x + px, y - 12, 7, 4, "#b8bec0");
      rect(ctx, x + px, y - 13, 7, 1, lid);
    }
    // The canopy
    for (const px of [11, 43]) rect(ctx, x + px, y - 29, 1, 21, "#6b4d32");
    awning(ctx, x + 5, y - 34, 46, "#3f7f94", "#f3e6cb");
    rect(ctx, x + 20, y - 43, 16, 8, "#f3e6cb");
    rect(ctx, x + 23, y - 40, 10, 2, "#c8583f");
    rect(ctx, x + 25, y - 42, 6, 1, "#e0a63f");
  },
  laundry(ctx, x, y, state) {
    wall(ctx, x + 2, y - 47, 52, 47, "#8fbdb0", "#6b9b92");
    roof(ctx, x, y - 57, 56, 10, ["#5b6f7e", "#485a68", "#7b91a0"], true);
    windowAt(ctx, x + 8, y - 42, 10, 7);
    windowAt(ctx, x + 37, y - 42, 10, 7);
    rect(ctx, x + 4, y - 24, 30, 24, "#2f2c33");
    if (state.asking) shutter(ctx, x + 4, y - 24, 30, 11);
    for (const mx of [6, 19]) {
      rect(ctx, x + mx, y - 13, 12, 13, "#e8ecec");
      rect(ctx, x + mx + 3, y - 9, 6, 6, "#7d98a3");
      rect(ctx, x + mx + 4, y - 8, 3, 3, "#b9d3d8");
      rect(ctx, x + mx + 1, y - 12, 4, 1, "#9fb0b4");
    }
    rect(ctx, x + 37, y - 20, 14, 20, "#c8583f");
    rect(ctx, x + 39, y - 18, 10, 18, "#a84632");
    rect(ctx, x + 47, y - 9, 1, 2, "#f0d28a");
    // Washing on the line
    rect(ctx, x + 2, y - 30, 52, 1, "#f6efe0");
    for (const [cx, fill, h] of [[5, "#f4ead6", 8], [13, "#d9745a", 6], [21, "#f0c566", 9], [30, "#5d86a8", 7], [38, "#f4ead6", 9], [46, "#a9688c", 6]] as const) {
      rect(ctx, x + cx, y - 29, 6, h, fill);
      rect(ctx, x + cx + 5, y - 29, 1, h, "rgba(30,22,24,0.18)");
    }
  },
  school(ctx, x, y) {
    wall(ctx, x + 1, y - 27, 56, 27, "#f1e3c2", "#d3bd93");
    roof(ctx, x - 1, y - 44, 60, 17, ["#8a4a44", "#6e3836", "#a9655a"]);
    // The middle gable and its clock
    for (let row = 0; row < 12; row += 1) rect(ctx, x + 29 - row, y - 48 + row, row * 2 + 1, 1, row < 2 ? "#a9655a" : "#f1e3c2");
    rect(ctx, x + 18, y - 36, 23, 9, "#f1e3c2");
    rect(ctx, x + 26, y - 41, 7, 7, "#6e3836");
    rect(ctx, x + 27, y - 40, 5, 5, "#fffaf0");
    rect(ctx, x + 29, y - 40, 1, 3, "#33252a");
    rect(ctx, x + 29, y - 38, 2, 1, "#33252a");
    for (const wx of [5, 15, 36, 46]) windowAt(ctx, x + wx, y - 20, 7, 9, "#fffaf0", "#55727a");
    rect(ctx, x + 25, y - 17, 9, 17, "#5c3f36");
    rect(ctx, x + 26, y - 16, 3, 15, "#7b5746");
    rect(ctx, x + 30, y - 16, 3, 15, "#7b5746");
    rect(ctx, x + 23, y - 1, 13, 2, "#cdbb94");
    // Flower beds
    for (let i = 0; i < 8; i += 1) {
      const px = x + 3 + i * 7 - (i > 3 ? -2 : 0);
      if (px > x + 20 && px < x + 38) continue;
      rect(ctx, px, y, 5, 2, "#5d8450");
      rect(ctx, px + 1 + (i % 3), y - 1, 1, 1, i % 2 ? "#e5a59a" : "#f0d28a");
    }
  },
  clinic(ctx, x, y, state) {
    wall(ctx, x + 2, y - 36, 52, 36, "#f2f0e6", "#cfd3c8");
    rect(ctx, x, y - 41, 56, 6, "#5f9a86");
    rect(ctx, x, y - 41, 56, 1, "#8cc0aa");
    rect(ctx, x, y - 36, 56, 1, "#3f6b5e");
    windowAt(ctx, x + 6, y - 21, 14, 11, "#5f9a86", "#5d7c84");
    windowAt(ctx, x + 37, y - 21, 13, 9, "#5f9a86", "#5d7c84");
    rect(ctx, x + 23, y - 20, 11, 20, "#5f9a86");
    rect(ctx, x + 24, y - 19, 9, 18, "#a9cfd0");
    rect(ctx, x + 28, y - 19, 1, 18, "#5f9a86");
    if (state.asking) shutter(ctx, x + 6, y - 21, 14, 6);
    // A paw on the sign
    rect(ctx, x + 21, y - 54, 15, 14, "#f2f0e6");
    rect(ctx, x + 26, y - 47, 5, 4, "#c8583f");
    for (const [px, py] of [[24, -50], [27, -52], [30, -52], [32, -50]]) rect(ctx, x + px, y + py, 2, 2, "#c8583f");
    // The dog that waits outside
    rect(ctx, x + 42, y + 1, 7, 4, "#b98553");
    rect(ctx, x + 47, y - 2, 4, 4, "#b98553");
    rect(ctx, x + 50, y - 1, 1, 1, "#33252a");
    rect(ctx, x + 47, y - 3, 1, 2, "#8a5f38");
    rect(ctx, x + 42, y + 5, 1, 2, "#8a5f38");
    rect(ctx, x + 47, y + 5, 1, 2, "#8a5f38");
    rect(ctx, x + 41, y, 1, 2, "#8a5f38");
  },
  farm(ctx, x, y) {
    // Beds of vegetables
    for (let row = 0; row < 5; row += 1) {
      const top = y - 34 + row * 8;
      rect(ctx, x + 20, top, 38, 6, "#8d6844");
      rect(ctx, x + 20, top + 5, 38, 1, "#6b4d32");
      for (let i = 0; i < 9; i += 1) {
        const lush = row % 2 ? ["#5a8a45", "#8dbb5c"] : ["#6d9a4c", "#a8c866"];
        rect(ctx, x + 22 + i * 4, top - 1, 3, 4, lush[0]);
        rect(ctx, x + 23 + i * 4, top - 1, 1, 2, lush[1]);
        if (row === 3) rect(ctx, x + 23 + i * 4, top + 2, 1, 1, "#d9553c");
      }
    }
    // The hut
    rect(ctx, x + 1, y - 22, 17, 22, "#a9845a");
    for (let i = 0; i < 5; i += 1) rect(ctx, x + 1 + i * 4, y - 22, 1, 22, "#8a683f");
    windowAt(ctx, x + 6, y - 16, 7, 6, "#6b4d32");
    roof(ctx, x - 2, y - 33, 23, 11, ["#b89a5e", "#957a45", "#d4b878"]);
    // A water jar
    rect(ctx, x + 14, y - 5, 6, 6, "#7a5548");
    rect(ctx, x + 15, y - 6, 4, 1, "#a87a66");
    rect(ctx, x + 15, y - 3, 1, 2, "#a87a66");
  },
  pier(ctx, x, y) {
    rect(ctx, x, y - 6, 60, 8, "#a07a50");
    for (let i = 0; i < 15; i += 1) rect(ctx, x + i * 4, y - 6, 1, 8, "#7c5a36");
    rect(ctx, x, y + 2, 60, 2, "#5a422c");
    for (const px of [8, 46]) rect(ctx, x + px, y - 28, 2, 23, "#6b4d32");
    rect(ctx, x + 14, y - 11, 26, 2, "#c49a63");
    rect(ctx, x + 16, y - 9, 2, 4, "#7c5a36");
    rect(ctx, x + 36, y - 9, 2, 4, "#7c5a36");
    roof(ctx, x + 2, y - 42, 52, 14, ["#3f7f94", "#326879", "#66a5b5"], true);
    rect(ctx, x + 20, y - 26, 16, 8, "#f3e6cb");
    rect(ctx, x + 23, y - 22, 10, 2, "#326879");
    rect(ctx, x + 25, y - 24, 5, 2, "#c8583f");
  },
  market(ctx, x, y) {
    for (const [sx, a, b, goods] of [[1, "#d9745a", "#f3e6cb", "#f0c566"], [19, "#5d9a8c", "#f3e6cb", "#d9553c"], [37, "#e0a63f", "#f3e6cb", "#7fae5a"]] as const) {
      rect(ctx, x + sx + 1, y - 24, 1, 24, "#6b4d32");
      rect(ctx, x + sx + 17, y - 24, 1, 24, "#6b4d32");
      awning(ctx, x + sx, y - 28, 19, a, b);
      rect(ctx, x + sx + 2, y - 9, 15, 9, "#a37b4d");
      rect(ctx, x + sx + 2, y - 5, 15, 1, "#7c5a36");
      for (let i = 0; i < 5; i += 1) rect(ctx, x + sx + 3 + i * 3, y - 11, 2, 2, goods);
    }
    crate(ctx, x + 6, y + 7, "#f0c566");
    crate(ctx, x + 16, y + 8, "#d9553c");
    crate(ctx, x + 44, y + 7, "#7fae5a");
  },
  workshop(ctx, x, y) {
    rect(ctx, x + 1, y - 38, 56, 38, "#9a6b48");
    for (let i = 0; i < 14; i += 1) rect(ctx, x + 1 + i * 4, y - 38, 1, 38, "#7d5337");
    // A wide round roof
    for (let row = 0; row < 18; row += 1) {
      const half = Math.round(29 * Math.sqrt(1 - ((17 - row) / 19) ** 2)) + 1;
      for (let col = -half; col < half; col += 1) {
        rect(ctx, x + 29 + col, y - 54 + row, 1, 1, (col + 60) % 5 === 0 ? "#4b6b66" : dither(x + col, y + row, 0.7 - row / 16) ? "#8fb0a4" : "#6b9088");
      }
    }
    rect(ctx, x, y - 36, 58, 1, "#33433f");
    // Open doors, and a hull on its stand
    rect(ctx, x + 12, y - 27, 33, 27, "#2f2326");
    rect(ctx, x + 8, y - 27, 4, 27, "#b98a5e");
    rect(ctx, x + 45, y - 27, 4, 27, "#b98a5e");
    rect(ctx, x + 16, y - 12, 25, 5, "#d9a066");
    rect(ctx, x + 14, y - 13, 29, 2, "#f0c58a");
    rect(ctx, x + 19, y - 7, 19, 2, "#b07a48");
    rect(ctx, x + 20, y - 5, 2, 5, "#7d5337");
    rect(ctx, x + 35, y - 5, 2, 5, "#7d5337");
    // Planks leaning on the wall
    rect(ctx, x + 51, y - 20, 2, 20, "#d9a066");
    rect(ctx, x + 54, y - 17, 2, 17, "#c08c54");
  },
  home(ctx, x, y) {
    rect(ctx, x + 6, y - 13, 44, 13, "rgba(38,30,32,0.55)");
    for (const px of [6, 20, 35, 48]) rect(ctx, x + px, y - 14, 2, 14, "#6b4d32");
    rect(ctx, x + 3, y - 36, 50, 22, "#b78457");
    for (let i = 0; i < 7; i += 1) rect(ctx, x + 3, y - 34 + i * 3, 50, 1, "#9a6b43");
    rect(ctx, x + 3, y - 15, 50, 2, "#7d5337");
    windowAt(ctx, x + 9, y - 30, 8, 8, "#e9d6b0");
    windowAt(ctx, x + 38, y - 30, 8, 8, "#e9d6b0");
    rect(ctx, x + 23, y - 31, 9, 16, "#6b4d32");
    rect(ctx, x + 24, y - 30, 7, 15, "#8a6340");
    roof(ctx, x, y - 53, 56, 17, ["#a5573f", "#854330", "#c67a58"]);
    for (let i = 0; i < 5; i += 1) rect(ctx, x + 24 + i, y - 13 + i * 3, 8, 2, i % 2 ? "#a37b4d" : "#c49a63");
    // Pots under the eaves
    rect(ctx, x + 41, y - 3, 5, 4, "#b8653f");
    rect(ctx, x + 40, y - 7, 7, 4, "#5d8450");
    rect(ctx, x + 42, y - 8, 2, 2, "#e5a59a");
  },
  sala(ctx, x, y) {
    rect(ctx, x + 3, y - 5, 50, 6, "#d9c9a4");
    rect(ctx, x + 3, y, 50, 2, "#a8966f");
    for (const px of [7, 21, 34, 47]) rect(ctx, x + px, y - 26, 2, 22, "#8c3f35");
    rect(ctx, x + 7, y - 9, 42, 1, "#8c3f35");
    // A low table with something open on it
    rect(ctx, x + 22, y - 10, 13, 2, "#7d5337");
    rect(ctx, x + 25, y - 12, 7, 2, "#fffaf0");
    rect(ctx, x + 28, y - 12, 1, 2, "#b8ad97");
    roof(ctx, x, y - 38, 56, 12, ["#c0683c", "#9c4f2d", "#dd8b56"]);
    roof(ctx, x + 9, y - 49, 38, 12, ["#c0683c", "#9c4f2d", "#dd8b56"]);
    rect(ctx, x + 27, y - 56, 2, 8, "#e0b45c");
    rect(ctx, x, y - 28, 3, 1, "#e0b45c");
    rect(ctx, x + 53, y - 28, 3, 1, "#e0b45c");
  },
};

export function drawBuilding(ctx: Ctx, kind: PlaceKind, x: number, y: number, state: BuildingState): void {
  if (kind !== "foodboat") shadow(ctx, x - 5, y - 3, 60, 8);
  DRAW[kind](ctx, x, y, state);
  if (state.kept) bunting(ctx, x, y, kind);
  if (state.stopped) {
    // A small wooden plaque: it was tried here, and this is why it stopped.
    rect(ctx, x + 47, y - 5, 1, 9, "#5a422c");
    rect(ctx, x + 42, y - 11, 11, 7, "#7d5a3a");
    rect(ctx, x + 42, y - 11, 11, 1, "#a37b4d");
    rect(ctx, x + 44, y - 9, 7, 1, "#e9d6b0");
    rect(ctx, x + 44, y - 7, 5, 1, "#e9d6b0");
  }
}

/** Flags along the eaves. They stay as long as the thing is in use. */
function bunting(ctx: Ctx, x: number, y: number, kind: PlaceKind): void {
  const top = kind === "farm" ? y - 38 : y - 27;
  const colors = ["#e8702a", "#f3e6cb", "#3f86a8", "#f0c566", "#5d8f55"];
  for (let i = 0; i < 9; i += 1) {
    const px = x + 2 + i * 6;
    const sag = Math.round(3 * Math.sin((i / 8) * Math.PI));
    rect(ctx, px, top + sag, 6, 1, "#fff6e2");
    rect(ctx, px + 1, top + sag + 1, 4, 2, colors[i % 5]);
    rect(ctx, px + 2, top + sag + 3, 2, 1, colors[i % 5]);
  }
}
