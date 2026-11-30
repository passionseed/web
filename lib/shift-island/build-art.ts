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
import { BUILD_PIECES, CLOSEUP_SPOT_FEET, MAP_SPOT_FEET, closeupSpotX, maxLevel, type BuildPieceKey, type IslandBuilds, type PlotPiece } from "./builds";

type Art = readonly string[];

/**
 * Close-up sprites, `${piece}_${level}`, at most 16 wide and 20 tall: a
 * level-1 piece about a third of a grown trunk's height, the highest level
 * about two thirds. The bottom row stands on its spot's grass row.
 */
export const CLOSEUP_ART: Readonly<Record<string, Art>> = {
  // A wooden planter: sprouts, then flowers, then a full bloom.
  flowers_1: [
    "..n.....n.....n.",
    ".nmn...nmn...nmn",
    "..m..j..m..j..m.",
    "..m.jmj.m.jmj.m.",
    "..m..m..m..m..m.",
    "oeeeeeeeeeeeeeeo",
    "occcccccccccccco",
    "ocbbcbbcbbcbbcbo",
    "obbbbbbbbbbbbbbo",
    ".oooooooooooooo.",
  ],
  flowers_2: [
    "..r.......p.....",
    ".rir.....pip..y.",
    "..r..y....p..yiy",
    "..m.yiy...m...y.",
    ".nm..y..r.m...m.",
    "..m..m.rir.mn.m.",
    "..mn.m..r..m.nm.",
    "..m..m..m..m..m.",
    "oeeeeeeeeeeeeeeo",
    "occcccccccccccco",
    "ocbbcbbcbbcbbcbo",
    "obbbbbbbbbbbbbbo",
    ".oooooooooooooo.",
  ],
  flowers_3: [
    "...p.......r....",
    "..pip..y..rir...",
    "...p..yiy..r..p.",
    ".r.m...y...m.pip",
    "rir.m..m.p.m..p.",
    ".r..m.nmpip.m.m.",
    ".m.y.m.m.p.mn.m.",
    ".myiymnm.m.m.m..",
    "nm.y.m.mym.m.mn.",
    ".m.m.mnmyiymnm..",
    "nmnmjmjm.y.mjmn.",
    "oeeeeeeeeeeeeeeo",
    "occcccccccccccco",
    "ocbbcbbcbbcbbcbo",
    "obbbbbbbbbbbbbbo",
    ".oooooooooooooo.",
  ],
  // A vegetable bed: sprouts in rows, then leaves, then a stake of tomatoes and a squash.
  garden_1: [
    "..j...j...j...j.",
    ".jmj.jmj.jmj.jmj",
    "..m...m...m...m.",
    ".jm..jm..jm..jm.",
    "..m...m...m...m.",
    "occcccccccccccco",
    "obcbcbcbcbcbcbco",
    "obbbbbbbbbbbbbbo",
    ".oooooooooooooo.",
  ],
  garden_2: [
    "..n....n....n...",
    ".nmn..nmn..nmn..",
    "nmlmnnmlmnnmlmn.",
    "mlmlmmlmlmmlmlm.",
    "nmlmnnmlmnnmlmn.",
    ".l.l..l.l..l.l..",
    "..l....l....l...",
    "occcccccccccccco",
    "obcbcbcbcbcbcbco",
    "obbbbbbbbbbbbbbo",
    ".oooooooooooooo.",
  ],
  garden_3: [
    "..........b.....",
    ".........nbn....",
    "..........br....",
    ".........rbrn...",
    "..n......nbr....",
    ".nmn....rrbn....",
    "nmlmn....nb.yyy.",
    "mlmlmn...nbyyeyy",
    ".l.lmlm...yeyyey",
    "..l.l.l...yyeyy.",
    "occcccccccccccco",
    "obcbcbcbcbcbcbco",
    "obbbbbbbbbbbbbbo",
    ".oooooooooooooo.",
  ],
  // The workshop: a canvas tent, a wooden hut, the hut with a lit window, chimney and flag.
  hut_1: [
    ".......b........",
    ".......b........",
    ".......oo.......",
    "......oiso......",
    ".....oiisso.....",
    "....oiissddo....",
    "...oiisssdddo...",
    "..oiissbbsdddo..",
    ".oiissbbbbsdddo.",
    "oiiisbbbbbbsdddo",
    "oooooooooooooooo",
  ],
  hut_2: [
    ".......oo.......",
    "......occo......",
    ".....occbco.....",
    "....occbbbco....",
    "...occbbbbbco...",
    "..occbbbbbbbco..",
    ".occbbbbbbbbbco.",
    "occcccccccccccco",
    ".oeeeeeeeeeeeeo.",
    ".oeouuoeeobboeo.",
    ".oeouuoeeobboeo.",
    ".oeooooeeobboeo.",
    ".oeeeeeeeobboeo.",
    ".oeeeeeeeobyoeo.",
    ".oeeeeeeeobboeo.",
    ".oooooooooooooo.",
  ],
  hut_3: [
    "..or........a...",
    "..orr......a.a..",
    "..orrr......a...",
    "..o....oo..ooo..",
    "..o...occo.oto..",
    "..o..occbcooto..",
    "..o.occbbbcoto..",
    "..ooccbbbbbcoo..",
    "..occbbbbbbbco..",
    ".occbbbbbbbbbco.",
    "occcccccccccccco",
    ".oeeeeeeeeeeeeo.",
    ".oeoyyoeeobboeo.",
    ".oeoyioeeobboeo.",
    ".oeooooeeobboeo.",
    ".oepnrpeeobboeo.",
    ".oeccccoeobyoeo.",
    ".oeeeeeeeobboeo.",
    ".oooooooooooooo.",
  ],
  // A workbench: the bench with a hammer, then a small prototype with a light on it.
  workbench_1: [
    "..........ttto..",
    "...........b....",
    "...........b....",
    "oeeeeeeeeeeeeeeo",
    "occcccccccccccco",
    ".ob..........bo.",
    ".ob..........bo.",
    ".obccccccccccbo.",
    ".ob..........bo.",
    ".oo..........oo.",
  ],
  workbench_2: [
    "...y............",
    "...o............",
    ".ooooo..........",
    ".oaaao.....ttto.",
    ".oyaio......b...",
    ".oaaao......b...",
    ".ooooo..aa......",
    "oeeeeeeeeeeeeeeo",
    "occcccccccccccco",
    ".ob..........bo.",
    ".ob..........bo.",
    ".obccccccccccbo.",
    ".ob..........bo.",
    ".oo..........oo.",
  ],
  // A bench, then the bench with a cushion and a potted plant at its end.
  bench_1: [
    ".oooooooooooooo.",
    ".oeeeeeeeeeeeeo.",
    ".occcccccccccco.",
    ".oooooooooooooo.",
    "..ob........bo..",
    "oeeeeeeeeeeeeeeo",
    "occcccccccccccco",
    ".ob..........bo.",
    ".ob..........bo.",
    ".oo..........oo.",
  ],
  bench_2: [
    "............nn..",
    "...........nmmn.",
    "oooooooooo.nmlmn",
    "oeeeeeeeeo..mlm.",
    "occcccccco...b..",
    "oooooooooo..oko.",
    ".ob.orro.bo.oko.",
    "oeeeeeeeeeeookko",
    "occccccccccookko",
    ".ob......bo.okko",
    ".ob......bo.okko",
    ".oo......oo.oooo",
  ],
  // A lamp post, then a taller post with two lamps.
  lamp_1: [
    "..ooo..",
    ".ozzzo.",
    ".oyiyo.",
    ".oyfyo.",
    ".oyiyo.",
    ".ozzzo.",
    "..ozo..",
    "..ozo..",
    "..ozo..",
    "..ozo..",
    "..ozo..",
    "..ozo..",
    ".ozzzo.",
    "ooooooo",
  ],
  lamp_2: [
    ".......o.......",
    "......ozo......",
    ".ooooooooooooo.",
    ".o.....z.....o.",
    "ooo...ozo...ooo",
    "oyo...ozo...oyo",
    "oio...ozo...oio",
    "oyo...ozo...oyo",
    "ooo...ozo...ooo",
    "......ozo......",
    "......ozo......",
    "......ozo......",
    "......ozo......",
    "......ozo......",
    "......ozo......",
    "......ozo......",
    ".....ozzzo.....",
    "....ooooooo....",
  ],
  // A small stone well with its roof and bucket.
  well_1: [
    "..oooooooooooo..",
    ".occccccccccbbo.",
    "occccccccccbbbbo",
    "oooooooooooooooo",
    "..ob........bo..",
    "..ob...b....bo..",
    "..ob...b....bo..",
    "..ob..oto...bo..",
    "..ob..oao...bo..",
    "..ob..ooo...bo..",
    ".oooooooooooooo.",
    "oaatataaataataao",
    "otaaatataatataao",
    "oaataaataaataato",
    "otaataaataataato",
    ".oooooooooooooo.",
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

/**
 * The close-up with the plot's pieces standing on its grass: the back row
 * (far and near spots) first, then the middle spots in front of them. A new
 * grid; the input is unchanged. No pieces returns the grid itself.
 */
export function withPieces(grid: PixelGrid, pieces: readonly PlotPiece[]): PixelGrid {
  if (!pieces.length) return grid;
  const out = grid.map((row) => row.slice());
  const feetOf = (spot: number) => CLOSEUP_SPOT_FEET[spot - 1] ?? CLOSEUP_SIZE.ground;
  const ordered = [...pieces].sort((a, b) => feetOf(a.spot) - feetOf(b.spot) || a.spot - b.spot);
  for (const p of ordered) {
    const art = closeupArt(p.piece, p.level);
    if (!art.length) continue;
    const x0 = closeupSpotX(p.spot, art[0].length);
    const y0 = feetOf(p.spot) - art.length + 1;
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
