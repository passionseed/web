/**
 * The Elemental island's frames for any live drawer: SHIFT's scene for the
 * Elemental layout, the plaza's people, the country's ground and Elemental's
 * own pieces (healing's sick look, element flags, lanterns, plot tags and
 * badge pips). The bot's GIFs (gif.ts, bot/src/elemental/webIsland.ts) and
 * the web's live island (components/hackathon/elemental/island/live) draw
 * from it. Split out of gif.ts so the browser can load it: nothing here
 * reaches the GIF or PNG encoders.
 *
 * Pure and deterministic: the same plots and options give the same pixels.
 */
import { TILE, spriteSize, type IslandScene, type SceneTree } from "../../../bot/src/quests/island/scene";
import { PixelImage } from "../../shift-island/live/pixelCanvas";
import { plazaWorld } from "../../shift-island/live/plaza";
import type { LiveActor } from "../../shift-island/live/types";

import { paintHealth } from "./healing";
import { elementalLayout, plazaCentrePx, type ElementalLayout, type Orientation } from "./layout";
import { namesFor, type NameFont } from "./names";
import { growLabels, labelRooms, placePlot, type PlotDrawing } from "./overlays";
import { TAG_GLYPH } from "./pixelFont";
import { drawTags, normalizeHealth, readPlots, type HealthInput } from "./plots";
import type { ElementalScene } from "./scene";
import { SECTOR_ORDER } from "./sectors";
import { Surface } from "./surface";
import { paintTerrain } from "./terrain";

export interface ElementalGifOptions {
  layout: Orientation;
  health?: HealthInput;
  /** A canvas and font for team names over the plots (names.ts); left out, plot numbers. */
  names?: NameFont;
  /**
   * A panel drawn once (the bot's leaderboard, bot/src/elemental/board.ts),
   * as wide as the layout: the island is cropped to its land (plus a strip of
   * sea) and the panel goes under it on every frame.
   */
  board?: Pick<Surface, "px" | "width" | "height">;
  /** People round the plaza's campfire (the web's figures, capped there); left out draws no campfire. */
  campfire?: number;
  /** People strolling on the plaza (crowd.ts, anonymous, capped there); 0 or left out draws none. */
  visitors?: number;
  /** Integer upscale to try (default 1); drops to fit Discord's width cap. */
  scale?: number;
}

/** SHIFT's scene for the Elemental layout: tiles, well and trees; Elemental's own pieces are drawn by decorate. */
export function elementalShiftScene(layout: ElementalLayout, plots: readonly PlotDrawing[]): IslandScene {
  const centre = plazaCentrePx(layout);
  const well = spriteSize("well");
  const boat = spriteSize("boat");
  const trees: SceneTree[] = plots.map((p) => ({
    slot: p.slot,
    stage: p.stage,
    sprite: p.tree.sprite,
    left: p.tree.x,
    top: p.tree.y,
    w: p.tree.w,
    h: p.tree.h,
    key: null,
    visitor: null,
    lantern: null,
    roots: null,
    mine: false,
  }));
  return {
    v: 1,
    cols: layout.cols,
    rows: layout.rows,
    tile: TILE,
    width: layout.width,
    height: layout.height,
    glyph: TAG_GLYPH,
    tiles: layout.tiles,
    paths: [],
    well: { x: Math.round(centre.x - well.w / 2), y: Math.round(centre.y - well.h / 2) },
    banner: null,
    boatStill: { x: TILE * 2, y: layout.height - TILE * 2 - boat.h },
    trees,
    tags: [],
    marker: null,
    lanes: { boatY: layout.height - 30, gullY: 6 },
  };
}

/** Sea kept round the land when the card crops to it. */
const CROP_MARGIN = TILE * 2;

/** Everything a GIF renderer needs for an Elemental island: SHIFT's scene, the plaza's people, and the per-frame overlay. */
export interface ElementalFrames {
  layout: ElementalLayout;
  scene: IslandScene;
  actors: LiveActor[];
  /** Elemental's own pieces over a full-scene frame, then the crop and the board. */
  decorate: (frame: PixelImage) => PixelImage;
  /** The country's terrain, painted once on the baked land layer's packed RGBA words (before the live trees). */
  land: (words: Uint32Array) => void;
  /**
   * Elemental's own pieces on any surface the layout's size: healing's sick
   * look, then each plot's flag and lantern, the tags and the pips, in
   * render.ts's order. decorate paints them over a frame; the web's live
   * island paints them once on a clear surface for its overlay layer, with
   * `health: false`, because its ground already carries the sick look, and
   * with `tags: false` for the whole-island view, where 133 name tags would
   * bury the island (flags and lanterns stay), or `names: false` close up,
   * where the web draws the names as sharp text over the canvas (number tags
   * and badge pips stay in the pixels).
   */
  decor: (surface: Surface, options?: { health?: boolean; tags?: boolean; names?: boolean }) => void;
  /**
   * The web's live ground: the country's terrain (land), then healing's
   * sector tint over it when a sector is below full health. The GIFs paint
   * health over each whole frame (decorate) instead. The live trees sway on
   * their own layer, so they keep their leaves: no bare crowns are baked here
   * or in decor.
   */
  liveGround: (words: Uint32Array) => void;
  /** Each plot as drawn, in slot order (tree, flag, tag and pips rects). */
  plots: PlotDrawing[];
}

export function elementalFrames(scene: Pick<ElementalScene, "plots">, options: ElementalGifOptions): ElementalFrames {
  const orientation: Orientation = options.layout === "portrait" ? "portrait" : "landscape";
  const layout = elementalLayout(orientation);
  const inputs = readPlots(scene);
  const fitName = namesFor(options.names, orientation);
  const rooms = fitName ? labelRooms(layout, inputs) : null;
  let plots = inputs.map((p) => {
    const room = rooms?.get(p.slot);
    return placePlot(layout, p, fitName?.(p.name, room && room.left + room.right) ?? null, room);
  });
  // The same second pass as render.ts: a cut name grows into room its neighbours left free.
  if (fitName) plots = growLabels(layout, plots, inputs, labelRooms(layout, inputs, false), (p, room) => fitName(p.name, room));
  const health = normalizeHealth(options.health);
  const sick = SECTOR_ORDER.some((e) => health[e] < 1);

  const board = options.board ?? null;
  if (board && (board.width !== layout.width || board.px.length !== board.width * board.height)) {
    throw new RangeError(`board must be ${layout.width} px wide`);
  }
  const crop = board
    ? (() => {
        const y = Math.max(layout.landBoxPx.y - CROP_MARGIN, 0);
        return { y, h: Math.min(layout.landBoxPx.y + layout.landBoxPx.h + CROP_MARGIN, layout.height) - y };
      })()
    : { y: 0, h: layout.height };

  const decor = (target: Surface, decorOptions?: { health?: boolean; tags?: boolean; names?: boolean }): void => {
    if (sick && decorOptions?.health !== false) paintHealth(target, { layout, health, trees: plots.map((p) => ({ slot: p.slot, sector: p.sector, stage: p.stage, ...p.tree })) });
    for (const p of plots) {
      target.sprite(p.flag.sprite, p.flag.x, p.flag.y);
      if (p.lantern) target.sprite(p.lantern.sprite, p.lantern.x, p.lantern.y);
    }
    if (decorOptions?.tags === false) return;
    drawTags(target, decorOptions?.names === false ? plots.filter((p) => !p.name) : plots);
    for (const p of plots) for (const pip of p.pips) target.sprite(pip.sprite, pip.x, pip.y);
  };

  const surface = new Surface(layout.width, layout.height);
  const decorate = (frame: PixelImage): PixelImage => {
    surface.px.set(frame.words());
    decor(surface);

    const out = PixelImage.opaque(layout.width, crop.h + (board?.height ?? 0));
    const words = out.words();
    words.set(surface.px.subarray(crop.y * layout.width, (crop.y + crop.h) * layout.width));
    if (board) words.set(board.px, crop.h * layout.width);
    return out;
  };

  const shiftScene = elementalShiftScene(layout, plots);
  const whole = (n: number | undefined) => Math.max(Math.floor(n ?? 0) || 0, 0);
  const campfire = options.campfire === undefined ? null : { count: whole(options.campfire) };
  const visitors = options.visitors ? { count: whole(options.visitors), team: 0, me: false } : null;
  const actors = plazaWorld(shiftScene, { festival: null, pins: null, campfire, visitors }).actors;
  const slots = plots.map((p) => p.slot);
  const land = (words: Uint32Array) => paintTerrain({ px: words, width: layout.width, height: layout.height }, layout, slots);
  const liveGround = (words: Uint32Array) => {
    land(words);
    if (!sick) return;
    const ground = new Surface(layout.width, layout.height);
    ground.px.set(words);
    paintHealth(ground, { layout, health, bare: false, trees: plots.map((p) => ({ slot: p.slot, sector: p.sector, stage: p.stage, ...p.tree })) });
    words.set(ground.px);
  };
  return { layout, scene: shiftScene, actors, decorate, land, decor, liveGround, plots };
}
