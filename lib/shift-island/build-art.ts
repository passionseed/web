/**
 * The pixel art of SHIFT Island builds (lib/shift-island/builds.ts): one
 * sprite per piece and level for the tree close-up, one small sprite per
 * piece for the island map. Palette-key rows like every island sprite
 * (bot/assets/island/sprites.ts: "o" the outline, browns for wood, greens,
 * the warm lights), so the close-up paints them in the island's own colours
 * and the map's atlas grades them with the hour like everything else.
 *
 * Pure: drawing onto a pixel grid allocates one copy of the grid; painting on
 * the map draws from the atlas into the baked overlay layer, once per scene
 * and phase, never per frame.
 */
import type { IslandScene } from "@/bot/src/quests/island/scene";

import type { AtlasRect } from "./live/atlas";
import type { DrawContext } from "./live/draw";
import { CLOSEUP_SIZE, type PixelGrid } from "./tree-closeup";
import { BUILD_PIECES, CLOSEUP_SPOT_FEET, MAP_SPOT_FEET, closeupSpotX, maxLevel, type BuildPieceKey, type IslandBuilds, type PlotPiece } from "./builds";

type Art = readonly string[];

/**
 * The close-up's inks: the tree's own technique, no outline. Each material
 * is a ramp from its lit tone to its shadow, lit from the top left like the
 * canopy and the bark; most ramps are the tree's and the ground's own colours
 * (lib/shift-island/tree-closeup.ts and the default oak and forest looks).
 */
export const CLOSEUP_INK: Readonly<Record<string, string>> = {
  // Wood, the oak bark's ramp with one lighter top.
  a: "#DDB07A", b: "#C89561", c: "#A97950", d: "#79583F", e: "#573631",
  // A terracotta roof and pot.
  R: "#E39A7C", S: "#C46B52", T: "#94503F", U: "#6B3A33",
  // Stone, the island's cool greys.
  "1": "#D4DBD4", "2": "#B8C7BF", "3": "#8E9C9A", "4": "#687577", "5": "#4C575A",
  // Tent canvas.
  K: "#F2E1B8", L: "#E2C99A", M: "#C9AC78", N: "#A58A5E",
  // Leaves, the forest canopy's ramp.
  h: "#D5D58A", l: "#8AB65E", m: "#55894F", n: "#3B6A48", o: "#2D4D3F",
  // Blossoms: pink (the canopy's), cream and gold, coral.
  p: "#F6CCC4", q: "#ECA6B2", r: "#E1618C",
  x: "#FFF1D6", y: "#F4C56A", Z: "#D99A3E",
  s: "#F2A08E", t: "#DE796C", u: "#B9574D",
  // Soil, the cut ground's own: topsoil, soil, deep, a light fleck.
  "6": "#6E5743", "7": "#5F4A3A", "8": "#503F33", "9": "#7A6450",
  // Iron.
  I: "#8E9C9A", J: "#5A6669", O: "#3E4A4D", P: "#2E3739",
  // Lamp light and window glass.
  G: "#FFF4C4", H: "#F4C56A", V: "#8ACBD0", W: "#59A9BE",
};

/**
 * Close-up sprites, `${piece}_${level}`, in CLOSEUP_INK, at most 16 wide and
 * 21 tall: a level-1 piece about a third of a grown trunk's height, the
 * highest level about two thirds. The bottom row stands where the trunk does,
 * on the grass's top edge; beds are mounds of the same soil, not boxes.
 */
export const CLOSEUP_ART: Readonly<Record<string, Art>> = {
  flowers_1: [
    "..l.....l.....l.",
    ".lmn...lmn...lmn",
    "..m..h..m..h..n.",
    "..m.lmn.m.lmn.n.",
    "..n..m..n..m..n.",
    "................",
    "...966669666777.",
    ".96666666666777.",
    "9666666966677778",
  ],
  flowers_2: [
    "..p.......s.....",
    ".pqq.....stt..x.",
    "..qr..x...tu.xyZ",
    "..m..xyZ..m...Z.",
    ".lm...Z..p.m..n.",
    "..m..m..pqr.l.n.",
    "..ml.m..r..m.ln.",
    "..m..n..n..m..n.",
    "................",
    "...966669666777.",
    ".96666666666777.",
    "9666666966677778",
  ],
  flowers_3: [
    "...p.......s....",
    "..pqq..x..stt...",
    "...qr.xyZ..tu.p.",
    ".s.m...Z...m.pqq",
    "sttu.m..m.p.m.qr",
    ".tu..m.lpqr.m.m.",
    ".m.x.m.m.r.mn.m.",
    ".mxyZmlm.m.m.m..",
    "lm.Z.m.mxm.m.mn.",
    ".m.m.mlmxyZmnm..",
    "lmlmhmhm.Z.mhml.",
    "................",
    "...966669666777.",
    ".96666666666777.",
    "9666666966677778",
  ],
  garden_1: [
    "..h...h...h...h.",
    ".lml.lml.lmn.lmn",
    "..m...m...m...n.",
    ".hm..hm..hm..hn.",
    "..m...m...m...n.",
    "................",
    "...966669666777.",
    ".96766676667677.",
    "9666766676667778",
  ],
  garden_2: [
    "..h....h....h...",
    ".lmh..lmh..lmn..",
    "lmmnl.mmnl.mmnn.",
    "mmnno.mnno.mnno.",
    ".mno..mno..mno..",
    "..n....n....n...",
    "................",
    "...966669666777.",
    ".96766676667677.",
    "9666766676667778",
  ],
  garden_3: [
    "..........b.....",
    ".........lcm....",
    "..........cs....",
    ".........stcl...",
    "..h......mcu....",
    ".lmh....stcm....",
    "lmmnl....mc.yyZ.",
    "mmnno....mcyxyZZ",
    ".mno.l....yyZyZZ",
    "..m.lmn...ZyZZZ.",
    "................",
    "...966669666777.",
    ".96766676667677.",
    "9666766676667778",
  ],
  hut_1: [
    ".......c........",
    ".......c........",
    ".......KL.......",
    "......KLLM......",
    ".....KLLLMM.....",
    "....KLLLLMMN....",
    "...KLLLLdMMMN...",
    "..KLLLLdedMMMN..",
    ".KLLLLdeeedMMMN.",
    "KLLLLLdeeeedMMNN",
  ],
  hut_2: [
    ".......RU.......",
    "......RSTU......",
    ".....RSSTTU.....",
    "....RSSSTTTU....",
    "...RSSSSTTTTU...",
    "..RSSSSSTTTTTU..",
    ".RSSSSSSTTTTTTU.",
    "................",
    "UTTTTTTTTTTTTTUU",
    ".abbbbbbbbbbbccd",
    ".acccccccccccccd",
    ".abVVbbbbbdeebcd",
    ".abVWbbbbbdeebcd",
    ".acccccccdeeccd.",
    ".abbbbbbbbdeebcd",
    ".abbbbbbbbdeGbcd",
    ".abbbbbbbbdeebcd",
    ".ccccccccccccddd",
  ],
  hut_3: [
    "..cs........1...",
    "..cst......1.1..",
    "..cstu......1...",
    "..c....RU..234..",
    "..c...RSTU.234..",
    "..c..RSSTTU234..",
    "..c.RSSSTTTU34..",
    "..cRSSSSTTTTU4..",
    "..RSSSSSTTTTTU..",
    ".RSSSSSSTTTTTTU.",
    "................",
    "UTTTTTTTTTTTTTUU",
    ".abbbbbbbbbbbccd",
    ".acccccccccccccd",
    ".abHHbbbbbdeebcd",
    ".abHGbbbbbdeebcd",
    ".acccccccdeeccd.",
    ".aqptsbbbbdeebcd",
    ".addddbbbbdeGbcd",
    ".abbbbbbbbdeebcd",
    ".ccccccccccccddd",
  ],
  workbench_1: [
    "..........IJJO..",
    "...........c....",
    "...........c....",
    "abbbbbbbbbbbbbbc",
    "cccccccccccccccd",
    ".bd..........bd.",
    ".bd..........bd.",
    ".bdccccccccccbd.",
    ".bd..........bd.",
    ".bd..........bd.",
  ],
  workbench_2: [
    "...G............",
    "...O............",
    ".IIJJO..........",
    ".IGJGO.....IJJO.",
    ".IJJJO......c...",
    ".JJJOO.st...c...",
    "abbbbbbbbbbbbbbc",
    "cccccccccccccccd",
    ".bd..........bd.",
    ".bd..........bd.",
    ".bdccccccccccbd.",
    ".bd..........bd.",
    ".bd..........bd.",
  ],
  bench_1: [
    ".abbbbbbbbbbbbc.",
    ".cccccccccccccd.",
    ".abbbbbbbbbbbbc.",
    ".cccccccccccccd.",
    "..bd........bd..",
    "abbbbbbbbbbbbbbc",
    "cccccccccccccccd",
    ".bd..........bd.",
    ".bd..........bd.",
  ],
  bench_2: [
    "............hl..",
    "...........lmmn.",
    ".abbbbbbbc.lmnno",
    ".cccccccccd.mno.",
    ".abbbbbbbc...c..",
    ".cccccccccd..c..",
    "..bd.stu.bd.RSTU",
    "abbbbbbbbbbcRSTU",
    "cccccccccccdRSTU",
    ".bd......bd.RSTU",
    ".bd......bd..TU.",
  ],
  lamp_1: [
    "..JJO..",
    ".IJJJO.",
    ".HGGHO.",
    ".HGxHO.",
    ".HGGHO.",
    ".JJJJO.",
    "..JO...",
    "..JO...",
    "..JO...",
    "..JO...",
    "..JO...",
    "..JO...",
    ".IJJO..",
    "IJJJJO.",
  ],
  lamp_2: [
    ".......J.......",
    "......IJO......",
    ".IJJJJJJJJJJJO.",
    ".J.....JO....O.",
    "IJO...IJO...IJO",
    "HGH...IJO...HGH",
    "GxG...IJO...GxG",
    "HGH...IJO...HGH",
    "JJO...IJO...JJO",
    "......IJO......",
    "......IJO......",
    "......IJO......",
    "......IJO......",
    "......IJO......",
    "......IJO......",
    "......IJO......",
    ".....IJJJO.....",
    "....IJJJJJO....",
  ],
  well_1: [
    "..abbbbbbbbbbc..",
    ".abbbbbbbbbbbcd.",
    "abbbbbbbbbbbccdd",
    "cccccccccccccddd",
    "..bd........bd..",
    "..bd...c....bd..",
    "..bd...c....bd..",
    "..bd..IJO...bd..",
    "..bd..JJO...bd..",
    ".11111111111112.",
    "1222242222422234",
    "2333343333433345",
    "4444444444444455",
    "2234222342223345",
    "3345333453334455",
  ],
};

/** Island map sprites, `build_${piece}`: one per piece whatever its level, at most 11 x 12. */
export const MAP_ART: Readonly<Record<string, Art>> = {
  build_flowers: [".r...p...y.", "rir.pip.yiy", ".rm..p.m.y.", "..m.nmnm.m.", "oeeeeeeeeeo", "occccccccco", ".ooooooooo."],
  build_garden: [".n...n...n.", "nmn.nmn.nmn", "mlm.mlm.mlm", ".l...l...l.", "occccccccco", "obcbcbcbcbo", ".ooooooooo."],
  build_hut: [
    ".....o.....",
    "....oco....",
    "...occco...",
    "..occbcco..",
    ".occbbbcco.",
    "occccccccco",
    ".oeeeeeeeo.",
    ".oeuueobeo.",
    ".oeuueobeo.",
    ".oeeeeobeo.",
    ".ooooooooo.",
  ],
  build_workbench: ["......tto.", ".......b..", "oeeeeeeeeo", "occcccccco", ".ob....bo.", ".ob....bo.", ".oo....oo."],
  build_bench: [".oooooooo.", ".oeeeeeeo.", ".oooooooo.", "oeeeeeeeeo", "occcccccco", ".oo....oo."],
  build_lamp: [".ooo.", "oyyyo", "oyiyo", "oyyyo", ".ooo.", ".ozo.", ".ozo.", ".ozo.", ".ozo.", ".ozo.", "ozzzo"],
  build_well: [".oooooooo.", "occccccbbo", "oooooooooo", ".ob....bo.", ".ob.ot.bo.", ".ob.oo.bo.", "oaataataao", "otaataatao", ".oooooooo."],
};

/** The close-up sprite of a piece at a level (clamped to the catalog's levels). */
export function closeupArt(piece: BuildPieceKey, level: number): Art {
  const max = maxLevel(piece);
  const l = Math.min(Math.max(Math.round(level) || 1, 1), max);
  return CLOSEUP_ART[`${piece}_${l}`] ?? [];
}

/** The map sprite name of a piece. */
export const mapSprite = (piece: BuildPieceKey) => `build_${piece}`;

/** The grass's own colours (tree-closeup.ts COLOR): its lit and plain blades, and the two shades under the trunk. */
const GRASS = { hi: "#B3C46B", blade: "#8FA957", mid: "#759349", shade: "#6A8744" };

/** Deterministic noise for a column, so the same plot always grows the same tufts. */
function tuftNoise(x: number, salt: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(salt | 0, 668265263) ^ 0x2b1d;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function put(out: PixelGrid, x: number, y: number, color: string): void {
  if (y >= 0 && y < out.length && x >= 0 && x < out[y].length) out[y][x] = color;
}

/**
 * The close-up with the plot's pieces standing on its grass, grounded the
 * way the trunk is: each base on the grass's top edge (the trunk's own base
 * row), a soft shadow in the grass under it (the shade ring the trunk casts,
 * a little wider than the base), and a few blades of grass in front of its
 * bottom edge. Far and near spots first, the middle ones over their sides.
 * A new grid; the input is unchanged. No pieces returns the grid itself.
 */
export function withPieces(grid: PixelGrid, pieces: readonly PlotPiece[]): PixelGrid {
  if (!pieces.length) return grid;
  const out = grid.map((row) => row.slice());
  const feetOf = (spot: number) => CLOSEUP_SPOT_FEET[spot - 1] ?? CLOSEUP_SIZE.ground - 1;
  const ordered = [...pieces].sort((a, b) => (a.spot === 3 || a.spot === 4 ? 1 : 0) - (b.spot === 3 || b.spot === 4 ? 1 : 0) || a.spot - b.spot);
  for (const p of ordered) {
    const art = closeupArt(p.piece, p.level);
    if (!art.length) continue;
    const x0 = closeupSpotX(p.spot, art[0].length);
    const feet = feetOf(p.spot);
    const y0 = feet - art.length + 1;
    const base = art[art.length - 1];
    const left = x0 + base.search(/[^.]/);
    const right = x0 + base.length - 1 - [...base].reverse().join("").search(/[^.]/);

    // The shadow first, in the grass under the base: a shade row a little wider, then a softer one.
    for (let x = left - 2; x <= right + 2; x++) put(out, x, feet + 1, GRASS.shade);
    for (let x = left; x <= right; x++) {
      const under = out[feet + 2]?.[x];
      if (under === GRASS.blade || under === GRASS.hi) put(out, x, feet + 2, GRASS.mid);
    }

    art.forEach((line, j) => {
      for (let i = 0; i < line.length; i++) {
        const ink = CLOSEUP_INK[line[i]];
        if (ink) put(out, x0 + i, y0 + j, ink);
      }
    });

    // Blades in front of the bottom edge, so the piece sinks into the grass.
    for (let x = left - 1; x <= right + 1; x++) {
      const n = tuftNoise(x, p.spot * 31 + p.level);
      if (n < 0.4) put(out, x, feet, n < 0.15 ? GRASS.hi : GRASS.blade);
      if (n < 0.12) put(out, x, feet - 1, GRASS.hi);
    }
  }
  return out;
}

/** Every map sprite, for the web's atlas (atmosphere.ts webSprites). Built once. */
let sprites: Readonly<Record<string, string[]>> | null = null;
export function buildSprites(): Readonly<Record<string, string[]>> {
  if (!sprites) {
    const out: Record<string, string[]> = {};
    for (const { key } of BUILD_PIECES) out[mapSprite(key)] = [...MAP_ART[mapSprite(key)]];
    sprites = out;
  }
  return sprites;
}

/** One piece on the island map: its sprite's top-left corner, its width and the row its base stands on, native pixels. */
export interface MapPiece {
  sprite: string;
  x: number;
  y: number;
  w: number;
  feet: number;
}

/**
 * The island scene as the website gets it: the bot's display list plus the
 * pieces of every plot the viewer may see (lib/shift-island/picture.ts; never
 * a plain plot). The bot's own scenes never carry them.
 */
export interface SceneWithBuilds extends IslandScene {
  builds?: IslandBuilds[];
}

/** The pieces a scene carries, or none. */
export function sceneBuilds(scene: IslandScene): readonly IslandBuilds[] {
  return (scene as SceneWithBuilds).builds ?? [];
}

/** The scene's trees, as much as placing pieces needs. */
interface TreeBox {
  slot: number;
  left: number;
  top: number;
}

/**
 * Where a plot's pieces stand on the island map, back to front (by their
 * feet), so the overlay paints nearer pieces over farther ones. Plots
 * without a tree in the scene are skipped.
 */
export function mapPieces(trees: readonly TreeBox[], builds: readonly { slot: number; pieces: readonly PlotPiece[] }[]): MapPiece[] {
  const bySlot = new Map(trees.map((t) => [t.slot, t]));
  const out: MapPiece[] = [];
  for (const plot of builds) {
    const tree = bySlot.get(plot.slot);
    if (!tree) continue;
    for (const p of plot.pieces) {
      const at = MAP_SPOT_FEET[p.spot - 1];
      const art = MAP_ART[mapSprite(p.piece)];
      if (!at || !art) continue;
      const w = art[0].length;
      const feet = tree.top + at.dy;
      out.push({ sprite: mapSprite(p.piece), x: tree.left + at.dx - Math.floor(w / 2), y: feet - art.length + 1, w, feet });
    }
  }
  return out.sort((a, b) => a.feet - b.feet || a.x - b.x);
}

/** The contact shadow under a map piece: a soft dark band, wider than its base, as the trees' mounds sit. */
const MAP_SHADOW = "rgba(40, 52, 36, 1)";

/**
 * Paints the pieces into the overlay layer (once per bake): each one's
 * contact shadow on the ground, then its sprite from the atlas.
 */
export function paintPieces<Img>(ctx: DrawContext<Img>, pieces: readonly MapPiece[], atlas: Img, rects: ReadonlyMap<string, AtlasRect>): void {
  ctx.imageSmoothingEnabled = false;
  for (const p of pieces) {
    const a = rects.get(p.sprite);
    if (!a) continue;
    ctx.fillStyle = MAP_SHADOW;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(p.x - 1, p.feet, p.w + 2, 2);
    ctx.globalAlpha = 0.14;
    ctx.fillRect(p.x - 2, p.feet + 1, p.w + 4, 1);
    ctx.globalAlpha = 1;
    ctx.drawImage(atlas, a.x, a.y, a.w, a.h, p.x, p.y, a.w, a.h);
  }
}
