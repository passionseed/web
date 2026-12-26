"use client";

import { useEffect, useRef } from "react";

export const wantsStill = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Calls `draw` about eight times a second while the canvas is on screen and the tab is open,
 * or once when the person asked for less motion.
 */
export function useTicker(target: React.RefObject<Element | null>, draw: (tick: number, now: number) => void): void {
  const latest = useRef(draw);
  useEffect(() => {
    latest.current = draw;
    if (wantsStill()) latest.current(0, performance.now());
  });
  useEffect(() => {
    if (wantsStill()) return;
    let frame = 0;
    let last = 0;
    let tick = 0;
    let visible = true;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    if (target.current) observer.observe(target.current);
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!visible || now - last < 110) return;
      last = now;
      tick += 1;
      latest.current(tick, now);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [target]);
}
