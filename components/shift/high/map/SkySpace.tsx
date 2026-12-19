"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

import type { Sky } from "@/lib/shift-high/sky";

import s from "./sky.module.css";

/** Star layers, nearest first: how much slower than the page each one scrolls. The far ones barely move. */
const DEPTHS = [0.18, 0.36, 0.56] as const;

/**
 * Space behind the sky. Its light changes with each belt the ship crosses: warm near the sun,
 * amber by Jupiter and Saturn, cold blue by Uranus and Neptune, and nearly black past the Kuiper
 * belt, where the galaxy shows. Three layers of stars drift at different speeds as the page scrolls.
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

  // Where each belt's middle lies, as a share of the sky's height: the light turns there.
  const at = (n: number) => {
    const belt = sky.belts.find((b) => b.n === n);
    return belt ? ((belt.y + belt.h / 2) / sky.h) * 100 : 100;
  };
  const turn = ((sky.belts[0]?.h ?? 0) / sky.h) * 50;
  const [a, b, c] = [at(1), at(2), at(3)];
  const light = `linear-gradient(to bottom,
    rgba(255, 170, 84, 0.42) 0%,
    rgba(206, 84, 70, 0.26) ${(a * 0.4).toFixed(2)}%,
    rgba(120, 36, 76, 0.24) ${(a - turn).toFixed(2)}%,
    rgba(214, 140, 40, 0.22) ${(a + turn).toFixed(2)}%,
    rgba(190, 116, 30, 0.2) ${(b - turn).toFixed(2)}%,
    rgba(8, 86, 190, 0.36) ${(b + turn).toFixed(2)}%,
    rgba(6, 58, 150, 0.34) ${(c - turn).toFixed(2)}%,
    rgba(0, 0, 6, 0.88) ${(c + turn).toFixed(2)}%,
    rgba(0, 0, 4, 0.94) 100%)`;

  return (
    <div ref={ref} className={s.space} aria-hidden="true">
      <div className={s.sunlight} />
      <div className={s.light} style={{ background: light }} />
      <div className={s.galaxy} style={{ top: `${(c + turn).toFixed(2)}%` }} />
      <div className={s.starBox}>
        {DEPTHS.map((depth, i) => (
          <div key={depth} className={s.stars} data-layer={i + 1} style={{ "--depth": depth } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}
