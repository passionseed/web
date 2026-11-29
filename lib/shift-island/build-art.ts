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
import { PALETTE } from "@/bot/assets/island/sprites";
import type { IslandScene } from "@/bot/src/quests/island/scene";

import type { AtlasRect } from "./live/atlas";
import type { DrawContext } from "./live/draw";
import { CLOSEUP_SIZE, type PixelGrid } from "./tree-closeup";
import { BUILD_PIECES, MAP_SPOT_FEET, closeupSpotX, maxLevel, type BuildPieceKey, type IslandBuilds, type PlotPiece } from "./builds";

type Art = readonly string[];

/**
 * Close-up sprites, `${piece}_${level}`, at most 12 wide. The bottom row
 * stands on the close-up's first grass row.
 */
export const CLOSEUP_ART: Readonly<Record<string, Art>> = {
  // A wooden planter: sprouts, then flowers, then a full bloom.
  flowers_1: [
    "............",
    "..j......j..",
    ".jmj.j..jmj.",
    "..m.jmj..m..",
    "..m..m...m..",
    "oeeeeeeeeeeo",
    "occcccccccco",
    "obbbbbbbbbbo",
    ".oooooooooo.",
  ],
  flowers_2: [
    "..r......p..",
    ".rir....pip.",
    "..r..y...p..",
    "..m.yiy..m..",
    ".nm..y..jm..",
    "..m.jmj..mn.",
    "oeeeeeeeeeeo",
    "occcccccccco",
    "obbbbbbbbbbo",
    ".oooooooooo.",
  ],
  flowers_3: [
    ".p....r.....",
    "pip..rir..y.",
    ".pm...r..yiy",
    "..m.y.m.p.y.",
    "r.myiy.mip.m",
    "irm.ymnm.p.m",
    ".rmnjmjmn.nm",
    "oeeeeeeeeeeo",
    "occcccccccco",
    "obbbbbbbbbbo",
    ".oooooooooo.",
  ],
  // A vegetable bed: sprouts in rows, then leaves, then a stake of tomatoes and a squash.
  garden_1: [
    "............",
    ".j...j...j..",
    "jmj.jmj.jmj.",
    ".m...m...m..",
    "occcccccccco",
    "obcbcbcbcbbo",
    ".oooooooooo.",
  ],
  garden_2: [
    "............",
    ".n...n....n.",
    "nmn.njmn.nmn",
    "mlmnmmlmnmlm",
    ".l..l.l..l..",
    "occcccccccco",
    "obcbcbcbcbbo",
    ".oooooooooo.",
  ],
  garden_3: [
    ".......b....",
    "......nbn...",
    ".......br...",
    ".n....rbn...",
    "nmn...nbrr..",
    "mlmn.n.b.yy.",
    ".lnmnml.yeyy",
    "..l.l.l.yyey",
    "occcccccccco",
    "obcbcbcbcbbo",
    ".oooooooooo.",
  ],
  // The workshop: a canvas lean-to, a wooden hut, the hut with a lit window, chimney and flag.
  hut_1: [
    ".....oo.....",
    "....oiso....",
    "...oiisso...",
    "...oisssdo..",
    "..oiisbsddo.",
    "..oisbbbsdo.",
    ".oiisbbbsddo",
    ".oisbbbbbsdo",
    "oooooooooooo",
  ],
  hut_2: [
    ".....oo.....",
    "....occo....",
    "...occbco...",
    "..occbbbco..",
    ".occbbbbbco.",
    "occcccccccco",
    ".oeeeeeeeeo.",
    ".oeuueoboeo.",
    ".oeuueobbeo.",
    ".oeeeeobbeo.",
    ".oeeeeobbeo.",
    ".oooooooooo.",
  ],
  hut_3: [
    "..r.........",
    "..rr.....oo.",
    "..o.oo...ot.",
    "..ooccoo.ot.",
    "..occbbcoot.",
    "..occbbbbco.",
    ".occbbbbbbco",
    "occcccccccco",
    ".oeeeeeeeeo.",
    ".oeyyeoboeo.",
    ".oeyieobbeo.",
    ".oeeeeobbeo.",
    ".oddeeobbeo.",
    ".oooooooooo.",
  ],
  // A workbench: the bench and a hammer, then a small prototype with a light and a saw.
  workbench_1: [
    "............",
    "......tto...",
    ".......b....",
    "oeeeeeeeeeeo",
    "occcccccccco",
    ".ob......bo.",
    ".ob......bo.",
    ".ob......bo.",
    ".oo......oo.",
  ],
  workbench_2: [
    "..ooo.......",
    ".otyto..tto.",
    ".oaaao...b..",
    ".otato.ooooo",
    "oeeeeeeeeeeo",
    "occcccccccco",
    ".ob.....tbo.",
    ".ob....ttbo.",
    ".ob......bo.",
    ".oo......oo.",
  ],
  // A bench, then the bench with a cushion and a potted plant beside it.
  bench_1: [
    "............",
    ".oooooooooo.",
    ".oeeeeeeeeo.",
    ".oooooooooo.",
    "oeeeeeeeeeeo",
    "occcccccccco",
    ".ob......bo.",
    ".oo......oo.",
  ],
  bench_2: [
    ".........n..",
    ".ooooooonmn.",
    ".oeeeeeeomlo",
    ".ooooooookko",
    "oeeerrreokko",
    "occcccccoooo",
    ".ob....bo...",
    ".oo....oo...",
  ],
  // A lamp post, then a taller post with two lamps.
  lamp_1: [
    "....oo....",
    "...oyyo...",
    "...oifo...",
    "...oyyo...",
    "....oo....",
    "....zo....",
    "....zo....",
    "....zo....",
    "....zo....",
    "....zo....",
    "....zo....",
    "...ozzo...",
    "..oooooo..",
  ],
  lamp_2: [
    "....oo....",
    "oo.ozzo.oo",
    "oyoooooooy",
    "oiyo.zo.oi",
    "oyyo.zo.oy",
    ".oo..zo..o",
    ".....zo...",
    ".....zo...",
    ".....zo...",
    ".....zo...",
    ".....zo...",
    ".....zo...",
    "....ozzo..",
    "...oooooo.",
  ],
  // A small stone well with its roof and bucket.
  well_1: [
    "..oooooooo..",
    ".occccccbbo.",
    "occccccbbbbo",
    ".ob......bo.",
    ".ob..b...bo.",
    ".ob.oto..bo.",
    ".ob.oao..bo.",
    "oaaoaataaato",
    "otaatataatao",
    "oaattaaattao",
    ".oooooooooo.",
  ],
};

/** Island map sprites, `build_${piece}`: a few pixels each, one per piece whatever its level. */
export const MAP_ART: Readonly<Record<string, Art>> = {
  build_flowers: [".r.p.y.", "rmpmymy", "oeeeeeo", ".ooooo."],
  build_garden: [".n.n.n.", "nmnmnmn", "occccco", ".ooooo."],
  build_hut: ["...oo...", "..occo..", ".occbco.", "occcccco", ".oeeeeo.", ".oeuobo.", ".oeeobo.", ".oooooo."],
  build_workbench: [".tto...", "oeeeeeo", "occccco", "ob...bo", "oo...oo"],
  build_bench: ["ooooooo", "oeeeeeo", "occccco", "oo...oo"],
  build_lamp: [".o.", "oyo", "oio", ".o.", ".z.", ".z.", ".z.", "ozo"],
  build_well: [".ooooo.", "occccbo", "ob...bo", "otaatto", "oaatato", ".ooooo."],
};

/** The close-up sprite of a piece at a level (clamped to the catalog's levels). */
export function closeupArt(piece: BuildPieceKey, level: number): Art {
  const max = maxLevel(piece);
  const l = Math.min(Math.max(Math.round(level) || 1, 1), max);
  return CLOSEUP_ART[`${piece}_${l}`] ?? [];
}

/** The map sprite name of a piece. */
export const mapSprite = (piece: BuildPieceKey) => `build_${piece}`;

/** The close-up's first grass row: a piece's bottom row stands here. */
const FEET_ROW = CLOSEUP_SIZE.ground + 1;

/**
 * The close-up with the plot's pieces standing on its grass, far spots
 * first so nearer pieces overlap them. A new grid; the input is unchanged.
 * No pieces returns the grid itself.
 */
export function withPieces(grid: PixelGrid, pieces: readonly PlotPiece[]): PixelGrid {
  if (!pieces.length) return grid;
  const out = grid.map((row) => row.slice());
  const ordered = [...pieces].sort((a, b) => a.spot - b.spot);
  for (const p of ordered) {
    const art = closeupArt(p.piece, p.level);
    if (!art.length) continue;
    const w = art[0].length;
    const x0 = closeupSpotX(p.spot, w);
    const y0 = FEET_ROW - art.length + 1;
    art.forEach((line, j) => {
      const y = y0 + j;
      if (y < 0 || y >= out.length) return;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === ".") continue;
        const x = x0 + i;
        if (x < 0 || x >= out[y].length) continue;
        out[y][x] = PALETTE[ch] ?? out[y][x];
      }
    });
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

/** One piece on the island map: its sprite's top-left corner, native pixels. */
export interface MapPiece {
  sprite: string;
  x: number;
  y: number;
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
  const out: (MapPiece & { feet: number })[] = [];
  for (const plot of builds) {
    const tree = bySlot.get(plot.slot);
    if (!tree) continue;
    for (const p of plot.pieces) {
      const at = MAP_SPOT_FEET[p.spot - 1];
      const art = MAP_ART[mapSprite(p.piece)];
      if (!at || !art) continue;
      const w = art[0].length;
      const feet = tree.top + at.dy;
      out.push({ sprite: mapSprite(p.piece), x: tree.left + at.dx - Math.floor(w / 2), y: feet - art.length + 1, feet });
    }
  }
  out.sort((a, b) => a.feet - b.feet || a.x - b.x);
  return out.map(({ sprite, x, y }) => ({ sprite, x, y }));
}

/** Paints the pieces from the atlas into the overlay layer (once per bake). */
export function paintPieces<Img>(ctx: DrawContext<Img>, pieces: readonly MapPiece[], atlas: Img, rects: ReadonlyMap<string, AtlasRect>): void {
  ctx.imageSmoothingEnabled = false;
  for (const p of pieces) {
    const a = rects.get(p.sprite);
    if (a) ctx.drawImage(atlas, a.x, a.y, a.w, a.h, p.x, p.y, a.w, a.h);
  }
}
