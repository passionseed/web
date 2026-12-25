"use client";

import { memo, useEffect, useRef } from "react";

import type { Sky } from "@/lib/shift-high/sky";

import { onSkyFrame } from "./frame";
import s from "./sky.module.css";

/**
 * Star layers, nearest first: how fast each moves next to the page (1 would be with it), and the
 * height its pattern repeats at. A layer is only as big as the screen plus one repeat, and is
 * slid back by one repeat whenever it has moved that far, so the stars seem endless while the
 * phone only ever holds three screen-sized layers.
 */
const LAYERS = [
  { speed: 0.82, tile: 600 },
  { speed: 0.64, tile: 330 },
  { speed: 0.44, tile: 170 },
] as const;

/**
 * Space behind the sky: one smooth blend from the page's royal blue by Earth to near black past
 * the Kuiper belt, where the galaxy fades in, and three layers of stars that drift at different
 * speeds as the page scrolls. (The sun that shrinks with distance is drawn in the sky itself.)
 *
 * Scrolling writes one transform per layer per frame and nothing else. Readers who ask for less
 * motion get still stars.
 */
export const SkySpace = memo(function SkySpace({ sky, light: ownLight, className = "" }: { sky: Sky; /** The blend down the sky, for a sky without the four zones. */ light?: string; /** For the blend and the galaxy, not the stars. */ className?: string }) {
  const layers = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    return onSkyFrame((scrollY) => {
      layers.current.forEach((el, i) => {
        if (!el) return;
        const { speed, tile } = LAYERS[i];
        el.style.transform = still.matches ? "" : `translate3d(0, ${(-((scrollY * speed) % tile)).toFixed(1)}px, 0)`;
      });
    });
  }, []);

  // One long, even blend down the whole sky, with a colour pinned at the middle of each zone and
  // nothing pinned at the belts, so there is no line where one zone ends. The base stays the page's
  // deep blue; each zone only leans it a little, and past the Kuiper belt it falls to near black.
  const share = (y: number) => `${((y / sky.h) * 100).toFixed(2)}%`;
  const middle = (zone: number) => {
    const own = sky.planets.filter((p) => p.zone === zone);
    return own.length ? (own[0].y + own[own.length - 1].y) / 2 : 0;
  };
  const kuiper = sky.belts.find((belt) => belt.n === 3);
  const dark = kuiper ? kuiper.y + kuiper.h / 2 : sky.h;
  const light = `linear-gradient(to bottom,
    rgba(10, 52, 242, 0) 0%,
    rgba(10, 52, 242, 0.3) 3%,
    rgba(10, 46, 226, 0.26) ${share(middle(1))},
    rgba(34, 40, 214, 0.2) ${share(middle(2))},
    rgba(4, 58, 170, 0.18) ${share(middle(3))},
    rgba(0, 4, 26, 0.6) ${share(dark)},
    rgba(0, 0, 6, 0.9) ${share(middle(4))},
    rgba(0, 0, 4, 0.94) 100%)`;

  return (
    <>
      <div className={s.starField} aria-hidden="true">
        {LAYERS.map((layer, i) => (
          <div
            key={layer.tile}
            ref={(el) => {
              layers.current[i] = el;
            }}
            className={s.stars}
            data-layer={i + 1}
            style={{ height: `calc(100% + ${layer.tile}px)` }}
          />
        ))}
      </div>
      <div className={`${s.space} ${className}`} aria-hidden="true">
        <div className={s.light} style={{ background: ownLight ?? light }} />
        <div className={s.galaxy} style={{ top: share(dark - 200) }} />
      </div>
    </>
  );
});
