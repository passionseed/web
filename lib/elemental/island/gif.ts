/**
 * The Elemental island as a looping GIF, the way the main SHIFT Discord and
 * the web show SHIFT's island: the sea shimmers, foam runs on the shore and
 * the trees catch a gust (bot/src/quests/island/gif.ts, which draws with the
 * web's living-island code).
 *
 * The frames themselves (SHIFT's scene for the Elemental layout and the
 * per-frame overlay of what only Elemental draws) live in frames.ts, which
 * the web's live island loads too; this file adds the GIF encoder.
 *
 * Pure and deterministic: the same plots and options give the same bytes.
 */
import { renderSceneGif } from "../../../bot/src/quests/island/gif";

import { elementalFrames, type ElementalGifOptions } from "./frames";
import type { ElementalScene } from "./scene";

export { elementalFrames, elementalShiftScene, type ElementalFrames, type ElementalGifOptions } from "./frames";

export interface RenderedElementalGif {
  gif: Buffer;
  width: number;
  height: number;
  frames: number;
}

/** The island with the bot's plain tiles (the fallback when the web look cannot be drawn). */
export function renderElementalGif(scene: Pick<ElementalScene, "plots">, options: ElementalGifOptions): RenderedElementalGif {
  const f = elementalFrames(scene, options);
  const rendered = renderSceneGif(f.scene, { scale: options.scale ?? 1, actors: f.actors, decorate: f.decorate, land: (img) => f.land(img.words()) });
  return { gif: rendered.gif, width: rendered.width, height: rendered.height, frames: rendered.frames };
}
