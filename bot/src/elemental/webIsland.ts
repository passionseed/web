// fx.ts names the browser canvas types; the bot compiles without the DOM lib otherwise.
/// <reference lib="dom" />
/**
 * The Elemental island as a looping GIF in the web's own look: the same
 * drawing code the island page runs in the browser (lib/shift-island/live
 * engine.ts), on a Node canvas (@napi-rs/canvas) instead of a DOM one.
 *
 * On top of the bot's plain tiles (lib/elemental/island/gif.ts) that adds
 * what the web bakes into its land layer (fx.ts bakeLand: grass in varied
 * tones, footpaths, tufts and flowers, hedges, rocks, shells, the shallows
 * and wet sand, soft contact shadows, pools of light) and what it draws per
 * frame (fx.ts hooks: the sea's rolling ripples and glints, the breeze's
 * petals, the campfire's smoke and warmth, the figures' shadows, birds and
 * butterflies), in the web's colour grade for the hour (grade.ts).
 *
 * One LOOP_TICKS loop, like the main SHIFT server's GIF. Sea, foam, trees
 * and people meet at the seam; the breeze, birds and butterflies run on
 * longer clocks, so they may jump once a loop.
 */
import { buildAtlasData, stylesOf } from "../../../lib/shift-island/live/atlas";
import { webSeaRects, webSprites } from "../../../lib/shift-island/live/atmosphere";
import { paintLand, paintOverlay, redrawRect, sceneModel, seaRectsFor, type DrawContext, type Layers } from "../../../lib/shift-island/live/draw";
import { IslandFx, type FxCanvasKit } from "../../../lib/shift-island/live/fx";
import { gradeRgb } from "../../../lib/shift-island/live/grade";
import { PixelImage } from "../../../lib/shift-island/live/pixelCanvas";
import type { LightPhase } from "../../../lib/shift-island/live/types";
import { elementalFrames, type ElementalGifOptions, type RenderedElementalGif } from "../../../lib/elemental/island/gif";
import type { ElementalScene } from "../../../lib/elemental/island/scene";
import { LOOP_TICKS, encodeLoop, loopActor, loopMotion } from "../quests/island/gif";

import { canvasLib, FONT } from "./board";

export interface WebIslandOptions extends ElementalGifOptions {
  /** The light of the hour (default day: the web's day grade is the plain palette). */
  phase?: LightPhase;
}

// The browser's canvas types as the web code names them.
type Ctx = Parameters<IslandFx["bakeLand"]>[0];
type Img = Parameters<IslandFx["bakeLand"]>[4];
type Canvas = ReturnType<FxCanvasKit["canvas"]>;

function sameWords(a: Uint32Array, b: Uint32Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Throws when the canvas module or a sprite is missing: callers fall back to the plain GIF. */
export function renderWebIslandGif(input: Pick<ElementalScene, "plots">, options: WebIslandOptions): RenderedElementalGif {
  const lib = canvasLib();
  const phase = options.phase ?? "day";
  // Team names on the plots in Bai Jamjuree, from the same canvas module, unless the caller passed a font.
  const names = options.names ?? { createCanvas: (w: number, h: number) => lib.createCanvas(w, h), family: FONT };
  const { scene, actors: cast, decorate, land: paintCountry } = elementalFrames(input, { ...options, names });
  const actors = cast.map(loopActor);
  const model = sceneModel(scene);
  const { width, height } = scene;

  // The DOM's canvas and the Node one share the 2D API the island uses; the casts say so to TypeScript.
  // fx.ts uploads baked pixels with the global ImageData, as in a browser.
  const g = globalThis as { ImageData?: unknown };
  g.ImageData ??= lib.ImageData;
  const newCanvas = (w: number, h: number) => lib.createCanvas(w, h) as unknown as Canvas;
  const ctxOf = (c: Canvas): Ctx => {
    const ctx = (c as unknown as { getContext(kind: "2d"): Ctx }).getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return ctx;
  };
  const kit: FxCanvasKit = { canvas: newCanvas, context: ctxOf };

  // The web's atlas: its sprite set in its grade of the hour.
  const data = buildAtlasData(phase, webSprites(), stylesOf(scene.trees), gradeRgb);
  const atlas = newCanvas(data.width, data.height);
  ctxOf(atlas).putImageData(new lib.ImageData(new Uint8ClampedArray(data.data), data.width, data.height) as unknown as Parameters<Ctx["putImageData"]>[0], 0, 0);

  // The land layer, baked once: tiles, then the web's terrain, water, shadows and light.
  const fx = new IslandFx(kit);
  const landCanvas = newCanvas(width, height);
  const land = ctxOf(landCanvas);
  paintLand(land as DrawContext<Img>, model, atlas, data.rects);
  // The Elemental country's terrain is the ground (in place of SHIFT's grass and its gusting tufts),
  // laid after the shallows and before the trees' and figures' shadows.
  fx.bakeLand(land, model, phase, actors, atlas, data.rects, [], (ctx) => {
    const ground = ctx.getImageData(0, 0, width, height);
    paintCountry(new Uint32Array(ground.data.buffer, ground.data.byteOffset, width * height));
    ctx.putImageData(ground, 0, 0);
  });
  const overlayCanvas = newCanvas(width, height);
  paintOverlay(ctxOf(overlayCanvas) as DrawContext<Img>, model, atlas, data.rects);
  const layers: Layers<Img> = {
    atlas,
    rects: data.rects,
    flipped: data.flipped,
    seaRects: webSeaRects(seaRectsFor(data.rects), data.rects),
    land: landCanvas,
    overlay: overlayCanvas,
  };

  const frameCanvas = newCanvas(width, height);
  const ctx = ctxOf(frameCanvas);
  const whole = { x: 0, y: 0, w: width, h: height };
  const swaying = model.trees.map((t) => t.b != null);
  const night = phase === "night";
  const opts = { frozen: false, lowDetail: false, span: { x: 0, w: width } };

  const frames: { img: PixelImage; ticks: number }[] = [];
  for (let tick = 0; tick < LOOP_TICKS; tick++) {
    const motion = Object.assign(loopMotion(tick, scene, swaying, night, actors), { tick });
    const hooks = fx.hooks(ctx, model, layers, motion, actors, opts);
    redrawRect(ctx as DrawContext<Img>, whole, model, layers, { motion, night, actors, fx: hooks });
    const raw = ctx.getImageData(0, 0, width, height);
    const img = decorate(new PixelImage(width, height, new Uint8ClampedArray(raw.data)));
    const last = frames[frames.length - 1];
    if (last && sameWords(last.img.words(), img.words())) last.ticks++;
    else frames.push({ img, ticks: 1 });
  }
  const r = encodeLoop(frames, options.scale ?? 1);
  return { gif: r.gif, width: r.width, height: r.height, frames: r.frames };
}
