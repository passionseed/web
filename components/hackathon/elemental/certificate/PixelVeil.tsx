"use client";

import { useEffect, useRef } from "react";

import { blockThresholds, seedFromKey } from "@/components/hackathon/poster/elemental/pixel-dissolve";

/**
 * The reveal: the certificate starts buried under the element's pixels, and
 * they clear block by block, the brand's corruption lifting off the calm
 * scene. `play` starts it; `onDone` fires when the last block is gone.
 * With reduced motion it never draws, so the certificate simply shows.
 */
export function PixelVeil({ colors, play, reduced, onDone, seed }: { colors: readonly string[]; play: boolean; reduced: boolean; onDone?: () => void; seed: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduced) {
      if (play) done.current?.();
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);
    const cols = width < 480 ? 18 : 28;
    const size = width / cols;
    const rows = Math.ceil(height / size);
    const n = cols * rows;
    const thresholds = blockThresholds(n, seedFromKey(seed));
    const fills = Array.from({ length: n }, (_, i) => colors[Math.floor(thresholds[(i * 7) % n] * colors.length) % colors.length]);

    // Blocks clear from left to right overall, with each block's own threshold breaking the line up.
    const order = (i: number) => 0.55 * thresholds[i] + 0.45 * ((i % cols) / cols);
    const draw = (p: number) => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < n; i++) {
        const o = order(i);
        if (o < p) continue;
        const x = (i % cols) * size;
        const y = Math.floor(i / cols) * size;
        // Blocks about to go flicker smaller, like pixels burning off.
        const edge = Math.min(1, (o - p) / 0.08);
        const s = size * (0.55 + 0.45 * edge);
        ctx.globalAlpha = 0.65 + 0.35 * edge;
        ctx.fillStyle = fills[i];
        ctx.fillRect(x + (size - s) / 2, y + (size - s) / 2, Math.ceil(s), Math.ceil(s));
      }
      ctx.globalAlpha = 1;
    };
    draw(0);
    if (!play) return;

    const duration = 1900;
    let raf = 0;
    const start = performance.now() + 250;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      draw(eased * 1.02);
      if (t < 1) raf = requestAnimationFrame(tick);
      else done.current?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [colors, play, reduced, seed]);

  if (reduced) return null;
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
