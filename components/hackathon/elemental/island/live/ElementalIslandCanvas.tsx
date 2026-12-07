"use client";

import { useEffect, useMemo, useState, type RefObject } from "react";

import IslandCanvas from "@/components/shift/island/live/IslandCanvas";
import { elementalFrames } from "@/lib/elemental/island/frames";
import type { ElementHealth } from "@/lib/elemental/island/healing";
import type { Orientation } from "@/lib/elemental/island/layout";
import type { NameFont } from "@/lib/elemental/island/names";
import { buildElementalScene } from "@/lib/elemental/island/scene";
import { Surface } from "@/lib/elemental/island/surface";
import type { ElementalPublicPlot } from "@/lib/supabase/elemental";

import { islandNamesFamily } from "./nameFont";

/**
 * The Elemental island drawn live by SHIFT High Island's engine
 * (lib/shift-island/live/engine.ts through IslandCanvas): the sea, foam,
 * swaying trees and the hour's light, on the Elemental country's ground
 * (frames.ts liveGround, the engine's optional `ground`), with Elemental's
 * own pieces baked once on its overlay layer (frames.ts decor, the engine's
 * optional `decor`): healing's bare branches, element flags, lanterns, the
 * team-name tags and badge pips, so the labels match the PNG pixel for pixel
 * in layout. Client only (next/dynamic, ssr false); any failure calls onFail
 * and the PNG under it stays.
 */
export interface ElementalIslandCanvasProps {
  plots: readonly ElementalPublicPlot[];
  health: Readonly<ElementHealth>;
  orientation: Orientation;
  /** liveVersion(plots, health): the art is rebuilt only when it changes. */
  version: string;
  /** False: the decor layer leaves out the name tags and badge pips (the whole island; flags and lanterns stay). Default true. */
  labels?: boolean;
  /**
   * The team names, fitted and placed as the picture draws them (native px):
   * the page draws them as text over the canvas, sharp at any zoom, so the
   * canvas leaves them out of its pixels. Called once per art build.
   */
  onLabels?: (labels: LiveLabel[]) => void;
  /** Native px the canvas shows (layout.ts frame): the island and the sea out to the screen's edges. Default: the scene. */
  crop?: { x: number; y: number; w: number; h: number };
  paused?: boolean;
  still?: boolean;
  className?: string;
  scroller?: RefObject<HTMLElement | null>;
  onReady?: () => void;
  onFail?: () => void;
}

/** A team name as the page draws it over the canvas: the fitted text and its label box, native px. */
export interface LiveLabel {
  slot: number;
  text: string;
  rect: { x: number; y: number; w: number; h: number };
}

/** How long the names font may take before the canvas gives up and the PNG stays. */
const FONT_WAIT_MS = 4000;

type FontState = { names: NameFont } | "loading" | "failed";

/** The names font for the labels, once the browser has it; "failed" keeps the PNG (its labels are names). */
function useNamesFont(): FontState {
  const [state, setState] = useState<FontState>("loading");
  useEffect(() => {
    let live = true;
    const family = islandNamesFamily();
    const names: NameFont = {
      createCanvas: (w, h) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        return c;
      },
      family,
    };
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    if (!family || !fonts?.load) {
      setState("failed");
      return;
    }
    const timer = window.setTimeout(() => live && setState("failed"), FONT_WAIT_MS);
    fonts
      .load(`700 12px "${family}"`, "ทีม Team")
      .then((faces) => {
        window.clearTimeout(timer);
        if (live) setState(faces.length > 0 ? { names } : "failed");
      })
      .catch(() => {
        window.clearTimeout(timer);
        if (live) setState("failed");
      });
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, []);
  return state;
}

export default function ElementalIslandCanvas({ plots, health, orientation, version, labels = true, onLabels, crop, paused, still, className, scroller, onReady, onFail }: ElementalIslandCanvasProps) {
  const font = useNamesFont();
  const names = typeof font === "object" ? font.names : null;

  useEffect(() => {
    if (font === "failed") onFail?.();
  }, [font, onFail]);

  // One build per island version and layout: the scene, the plaza's people, the ground and the decor layer.
  const art = useMemo(() => {
    if (!names) return null;
    try {
      const scene = buildElementalScene(
        plots.map((p) => ({ slot: p.slot, element: p.element, counted: p.counted, lit: p.lit, badges: p.badges, name: p.projectName }))
      );
      const f = elementalFrames(scene, { layout: orientation, health, names });
      const { width, height } = f.scene;
      // Two overlay layers: close up (number tags and pips; the names are the page's text) and the whole
      // island (flags and lanterns only). The engine rebakes when the decor changes.
      const bake = (tags: boolean): HTMLCanvasElement | null => {
        const decorPx = new Surface(width, height);
        f.decor(decorPx, { health: false, tags, names: false });
        const decorCanvas = document.createElement("canvas");
        decorCanvas.width = width;
        decorCanvas.height = height;
        const decorCtx = decorCanvas.getContext("2d");
        if (!decorCtx) return null;
        decorCtx.putImageData(new ImageData(new Uint8ClampedArray(decorPx.px.buffer as ArrayBuffer, decorPx.px.byteOffset, decorPx.px.byteLength), width, height), 0, 0);
        return decorCanvas;
      };
      const close = bake(true);
      const bare = bake(false);
      if (!close || !bare) return null;
      const named: LiveLabel[] = f.plots.flatMap((p) => (p.name ? [{ slot: p.slot, text: p.name.lines.join(" "), rect: { ...p.tag } }] : []));
      return {
        named,
        scene: f.scene,
        actors: f.actors,
        ground: (land: CanvasRenderingContext2D) => {
          const img = land.getImageData(0, 0, width, height);
          f.liveGround(new Uint32Array(img.data.buffer, img.data.byteOffset, width * height));
          land.putImageData(img, 0, 0);
        },
        decorClose: (overlay: CanvasRenderingContext2D) => overlay.drawImage(close, 0, 0),
        decorBare: (overlay: CanvasRenderingContext2D) => overlay.drawImage(bare, 0, 0),
      };
    } catch {
      return null;
    }
    // version stands for plots and health: a refresh with the same island keeps the same art.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names, version, orientation]);

  useEffect(() => {
    if (names && !art) onFail?.();
  }, [names, art, onFail]);

  useEffect(() => {
    if (art) onLabels?.(art.named);
  }, [art, onLabels]);

  if (!art) return null;
  return (
    <IslandCanvas
      scene={art.scene}
      actors={art.actors}
      ground={art.ground}
      decor={labels ? art.decorClose : art.decorBare}
      crop={crop}
      signposts={false}
      // Always daylight, like the PNG and the bot's GIF: the Elemental ground and decor are painted
      // in the day palette, so an evening tint on the atlas alone would leave dark trees on green land.
      phase="day"
      paused={paused}
      still={still}
      scroller={scroller}
      className={className}
      onReady={onReady}
      onFail={onFail}
    />
  );
}
