"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

import type { Sky } from "@/lib/shift-high/sky";

import s from "./sky.module.css";

/** Star layers, nearest first: how much slower than the page each one scrolls. The far ones barely move. */
const DEPTHS = [0.18, 0.36, 0.56] as const;

/**
 * Space behind the sky: one smooth blend from the page's royal blue by Earth to near black past
 * the Kuiper belt, where the galaxy fades in. Three layers of stars drift at different speeds as
 * the page scrolls. (The sun that shrinks with distance is drawn in the sky itself.)
 *
 * Scrolling only moves layers with transforms, once per frame, and never while the reader asks for
 * less motion. Without scripts the stars simply scroll with the page.
 */
export function SkySpace({ sky }: { sky: Sky }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const place = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const passed = still.matches ? 0 : Math.min(Math.max(-box.top, 0), box.height);
      el.style.setProperty("--passed", `${passed.toFixed(0)}px`);
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(place);
    };
    place();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    still.addEventListener("change", queue);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      still.removeEventListener("change", queue);
    };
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
    rgba(10, 52, 242, 0.34) 0%,
    rgba(10, 46, 226, 0.26) ${share(middle(1))},
    rgba(34, 40, 214, 0.2) ${share(middle(2))},
    rgba(4, 58, 170, 0.18) ${share(middle(3))},
    rgba(0, 4, 26, 0.6) ${share(dark)},
    rgba(0, 0, 6, 0.9) ${share(middle(4))},
    rgba(0, 0, 4, 0.94) 100%)`;

  return (
    <div ref={ref} className={s.space} aria-hidden="true">
      <div className={s.light} style={{ background: light }} />
      <div className={s.galaxy} style={{ top: share(dark - 200) }} />
      <div className={s.starBox}>
        {DEPTHS.map((depth, i) => (
          <div key={depth} className={s.stars} data-layer={i + 1} style={{ "--depth": depth } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}
