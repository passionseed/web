/**
 * The Elemental country's terrain art: ground tiles for each region and the
 * pieces that stand on them (mountain peaks, the volcano, pines, reeds,
 * rocks). Same format as sprites.ts (dot is transparent, one character per
 * native pixel, each a key into TERRAIN_PALETTE), but the rows are built by
 * small deterministic functions instead of typed by hand, so the textures
 * stay varied without a wall of strings. No imports and no randomness: the
 * bot and the web both load it, and the pixels never change between runs.
 *
 * Each region has its own ground colour so it reads at Discord's preview
 * size: Aether's pale sage highland with heather, Water's teal marsh, Earth's
 * deep forest floor and golden fields, Air's grey-green alpine meadow and
 * Fire's scorched ash (lighter away from the craters' black rock).
 */

export const TERRAIN_PALETTE: Readonly<Record<string, string>> = {
  // Aether highland
  H: "#B7C47F",
  h: "#CBD699",
  I: "#A3B26E",
  L: "#9D7BFF",
  // Water marsh
  M: "#6FB59A",
  m: "#8CCBB0",
  K: "#5A9F86",
  // Earth forest floor and fields
  F: "#4E8A3A",
  f: "#3E7330",
  T: "#6E6A2C",
  S: "#9A6A3A",
  s: "#7A4F2A",
  C: "#C8A94A",
  c: "#9CB84A",
  // Air alpine meadow and mountain rock
  A: "#A9B59C",
  a: "#BFC9B2",
  B: "#97A38D",
  G: "#8C9298",
  R: "#8A8C90",
  r: "#74767B",
  P: "#A4A6AA",
  Q: "#6A6C72",
  N: "#F3F5F8",
  n: "#C9D1DB",
  // Fire ash, lava and the volcano
  D: "#8A6A55",
  d: "#765A48",
  E: "#9C7C64",
  e: "#E2662A",
  V: "#E8561E",
  Y: "#FFAE3C",
  y: "#FFD25A",
  U: "#7A2A14",
  X: "#3D3330",
  x: "#2C2523",
  W: "#43352F",
  // Shared: outline, wood, foliage, smoke
  o: "#344447",
  w: "#6B4A2E",
  g: "#2F6B35",
  j: "#46894A",
  k: "#3F7D36",
  l: "#5A9A48",
  q: "#3F7D64",
  t: "#8A6A3A",
  z: "#B8B0AA",
  Z: "#D8D2CC",
};

/** A small integer hash in [0, 1). */
function rnd(x: number, y: number, s: number): number {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(s + 13, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A 16 x 16 ground tile: a base colour with specks, each [char, share]. */
function texture(seed: number, base: string, specks: readonly (readonly [string, number])[], pattern?: (x: number, y: number) => string | null): string[] {
  const rows: string[] = [];
  for (let y = 0; y < 16; y++) {
    let row = "";
    for (let x = 0; x < 16; x++) {
      let ch = pattern?.(x, y) ?? null;
      if (ch === null) {
        ch = base;
        let roll = rnd(x, y, seed);
        for (const [c, share] of specks) {
          if (roll < share) {
            ch = c;
            break;
          }
          roll -= share;
        }
      }
      row += ch;
    }
    rows.push(row);
  }
  return rows;
}

/** Farm rows: soil with a furrow every fourth row and a crop row between. */
function farm(seed: number, crop: string): string[] {
  return texture(seed, "S", [["s", 0.08]], (x, y) => {
    if (y % 4 === 0) return "s";
    if (y % 4 === 2) return rnd(x, y, seed) < 0.75 ? crop : "S";
    return null;
  });
}

/** A mountain peak, 34 x 24: lit left face, shaded right face, a jagged snow cap. */
function peak(): string[] {
  const W = 40;
  const H = 30;
  const rows: string[] = [];
  for (let j = 0; j < H; j++) {
    const half = ((j + 1) * 20) / H;
    const snowLine = 8 + Math.floor(rnd(0, j, 5) * 2);
    let row = "";
    for (let i = 0; i < W; i++) {
      const dx = i + 0.5 - 20;
      if (Math.abs(dx) > half) {
        row += ".";
        continue;
      }
      const edge = Math.abs(dx) > half - 1.2;
      const ridge = Math.abs(dx - (j % 5 === 0 ? 1 : 0)) < 0.6;
      if (edge) row += "Q";
      else if (j < snowLine && Math.abs(dx) < half - 0.5) row += dx < 0 ? "N" : "n";
      else if (ridge) row += "r";
      else if (dx < 0) row += rnd(i, j, 9) < 0.12 ? "R" : "P";
      else row += rnd(i, j, 11) < 0.12 ? "R" : "r";
    }
    rows.push(row);
  }
  return rows;
}

/** The volcano, 52 x 38: a smoking cone with a glowing crater and a lava run down its face. */
function volcano(): string[] {
  const W = 84;
  const H = 60;
  const rows: string[] = [];
  for (let j = 0; j < H; j++) {
    let row = "";
    for (let i = 0; i < W; i++) {
      const dx = i + 0.5 - 42;
      // Smoke above the crater.
      if (j < 12) {
        const puff = (Math.abs(dx - 6 + j * 0.7) < 5 - j * 0.3 || Math.abs(dx + 3 + j * 0.3) < 3.6 - j * 0.25) && rnd(i, j, 21) < 0.7;
        row += puff ? (j < 5 ? "Z" : "z") : ".";
        continue;
      }
      const y = j - 12;
      const half = 9 + (y * 33) / (H - 13);
      if (Math.abs(dx) > half) {
        row += ".";
        continue;
      }
      if (Math.abs(dx) > half - 1.1) row += "o";
      else if (y < 4) row += Math.abs(dx) < 7 ? (y === 0 ? "x" : rnd(i, j, 23) < 0.5 ? "Y" : "y") : "X";
      else {
        // The lava run: a wiggly line from the crater down the right face.
        const run = 3 + y * 0.4 + Math.sin(y * 0.45) * 2.2;
        const d = Math.abs(dx - run);
        if (d < 1) row += "Y";
        else if (d < 2) row += "V";
        else if (dx < -half * 0.35) row += rnd(i, j, 27) < 0.15 ? "D" : "E";
        else if (dx < half * 0.3) row += rnd(i, j, 29) < 0.15 ? "W" : "D";
        else row += rnd(i, j, 31) < 0.2 ? "x" : "W";
      }
    }
    rows.push(row);
  }
  return rows;
}

export const TERRAIN_SPRITES: Readonly<Record<string, readonly string[]>> = {
  terrain_highland_0: texture(1, "H", [["h", 0.12], ["I", 0.1], ["L", 0.05]]),
  terrain_highland_1: texture(2, "H", [["h", 0.1], ["I", 0.12], ["L", 0.08]]),
  terrain_marsh_0: texture(3, "M", [["K", 0.18], ["m", 0.08], ["q", 0.04]]),
  terrain_marsh_1: texture(4, "M", [["K", 0.14], ["m", 0.1], ["q", 0.06]]),
  terrain_forest_0: texture(5, "F", [["f", 0.22], ["T", 0.06], ["j", 0.04]]),
  terrain_forest_1: texture(6, "F", [["f", 0.18], ["T", 0.08], ["j", 0.05]]),
  terrain_farm_0: farm(7, "C"),
  terrain_farm_1: farm(8, "c"),
  terrain_alpine_0: texture(9, "A", [["B", 0.16], ["a", 0.1], ["G", 0.05]]),
  terrain_alpine_1: texture(10, "A", [["B", 0.12], ["a", 0.12], ["G", 0.07]]),
  terrain_mountain_0: texture(11, "R", [["r", 0.25], ["P", 0.12], ["Q", 0.05]]),
  terrain_mountain_1: texture(12, "R", [["r", 0.22], ["P", 0.14], ["Q", 0.06]]),
  terrain_ash_0: texture(13, "D", [["d", 0.2], ["E", 0.1], ["e", 0.012]]),
  terrain_ash_1: texture(14, "D", [["d", 0.16], ["E", 0.12], ["e", 0.02]]),
  terrain_lava_0: texture(15, "V", [["Y", 0.25], ["U", 0.15], ["y", 0.06]]),
  terrain_lava_1: texture(16, "V", [["Y", 0.2], ["U", 0.18], ["y", 0.08]]),
  terrain_volcano_0: texture(17, "X", [["x", 0.3], ["W", 0.1]]),
  terrain_volcano_1: texture(18, "X", [["x", 0.25], ["W", 0.12]]),
  decor_peak: peak(),
  decor_volcano: volcano(),
  decor_pine: [
    "....g....",
    "...ggg...",
    "..gjggg..",
    "...ggg...",
    "..gjggg..",
    ".gjgggg..",
    "..gggg...",
    ".gjggggg.",
    "gjgggggg.",
    ".gggggg..",
    "gjggggggg",
    "....w....",
    "....w....",
  ],
  decor_oak: [
    "...kkkk...",
    "..klllkk..",
    ".kllkkkkk.",
    "kllkkkkkkk",
    "klkkkkkkkk",
    ".kkkkkkkk.",
    "..kkkkkk..",
    "....ww....",
    "....ww....",
  ],
  decor_reed: [
    ".t...t.",
    ".q.t.q.",
    ".q.q.q.",
    "q..q..q",
    "q.qq.q.",
    ".qq.qq.",
  ],
  decor_rock: [
    "..oooo.",
    ".oPPPRo",
    "oPPRRRo",
    "oRRrrro",
    ".ooooo.",
  ],
  decor_ashrock: [
    "..oooo.",
    ".oEEDDo",
    "oEDDDWo",
    "oDWWWxo",
    ".ooooo.",
  ],
  decor_heather: [
    ".L.L.",
    "LkLkL",
    ".kkk.",
  ],
  decor_hay: [
    "..CCC..",
    ".CCCCC.",
    "CCtCCtC",
    "CCCCCCC",
  ],
};
