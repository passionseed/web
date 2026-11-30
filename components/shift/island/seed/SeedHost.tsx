"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

import { PixelIcon } from "@/components/shift/poster/pixel/PixelRects";
import { SEED_INK, SEED_LOOP_TICKS, SEED_PORTRAIT_SIZE, SEED_TICK_MS, seedPortraitFrame, seedPortraitName, type SeedMood } from "@/lib/shift-island/seed-art";

import { useReducedMotion } from "../useReducedMotion";
import styles from "./seed.module.css";

export interface SeedHostProps {
  /** idle: the flame flickers and the eyes blink now and then; happy: "you came!"; thinking: eyes up, one brow raised. */
  mood?: SeedMood;
  /**
   * The portrait's side in CSS px. It is drawn at the nearest whole multiple
   * of its 32 pixels (never under 1x), so every pixel stays square: 64 is 2x,
   * 128 is 4x.
   */
  size?: number;
  /** The seed's line, in a walnut speech bubble to its right. None: the seed alone. */
  children?: ReactNode;
  className?: string;
}

/** The island's tick while motion is allowed; still at 0 otherwise (and on the server). */
function useSeedTick(animate: boolean): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!animate) return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % SEED_LOOP_TICKS), SEED_TICK_MS);
    return () => window.clearInterval(id);
  }, [animate]);
  return animate ? tick : 0;
}

/**
 * PassionSeed's seed as the island's host: the pixel portrait
 * (lib/shift-island/seed-art.ts) drawn as hard-edged SVG rects like every
 * island icon, with an optional speech bubble. Decoration only: the bubble's
 * words are the content. Under reduced motion it shows its still frame.
 */
export function SeedHost({ mood = "idle", size = 64, children, className = "" }: SeedHostProps) {
  const reduced = useReducedMotion();
  const name = seedPortraitName(mood, useSeedTick(!reduced));
  const scale = Math.max(1, Math.round(size / SEED_PORTRAIT_SIZE));
  // A new frame every few ticks: the same name reuses the same element, so React leaves the SVG alone.
  const portrait = useMemo(() => <PixelIcon grid={[...seedPortraitFrame(name)]} palette={SEED_INK} scale={scale} className={styles.portrait} />, [name, scale]);
  const hasLine = children != null && children !== false && children !== "";

  return (
    <div className={`${styles.host} ${className}`} data-mood={mood}>
      {portrait}
      {hasLine ? (
        <div className={styles.bubble}>
          <p className={styles.bubbleText}>{children}</p>
        </div>
      ) : null}
    </div>
  );
}
