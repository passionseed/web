"use client";

import { isValidElement, useEffect, useMemo, useState, type ReactNode } from "react";

import { PixelIcon } from "@/components/shift/poster/pixel/PixelRects";
import {
  HOST_GRID,
  HOST_GRIDS,
  HOST_IDLE_LOOP,
  HOST_PALETTE,
  SEED_MOUTH_FLAP_MS,
  SEED_TALK_MS,
  seedFrame,
  seedHeldFrame,
  type SeedMood,
} from "@/lib/shift-island/seed-art";

import { useReducedMotion } from "../useReducedMotion";
import styles from "./seed.module.css";

export interface SeedHostProps {
  /** idle: P'Seed's idle loop (the flame sways, the eyes blink), talking while a line is new; happy: the cheer; thinking: the wink. */
  mood?: SeedMood;
  /**
   * The portrait's side in CSS px. It is drawn at the nearest whole multiple
   * of its 32 pixels (never under 1x), so every pixel stays square: 64 is 2x,
   * 128 is 4x.
   */
  size?: number;
  /** P'Seed's line, in a walnut speech bubble to its right. None: P'Seed alone. */
  children?: ReactNode;
  className?: string;
}

/** The words in a line (strings and numbers, through elements and arrays), so a new line can be told from a re-render. */
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/**
 * True while `line` is new: from when it appears until SEED_TALK_MS later.
 * The last line that finished talking is remembered, so a re-render with the
 * same words stays quiet and a different line talks again.
 */
function useTalking(line: string, enabled: boolean): boolean {
  const [doneLine, setDoneLine] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || !line) return;
    const id = window.setTimeout(() => setDoneLine(line), SEED_TALK_MS);
    return () => window.clearTimeout(id);
  }, [line, enabled]);
  return enabled && line !== "" && line !== doneLine;
}

/**
 * P'Seed, Career Radar's guide, as the island's host: its pixel portrait
 * (lib/shift-island/seed-art.ts, a copy of Radar's grids) drawn as hard-edged
 * SVG rects, with an optional speech bubble. It plays like Radar's GuideNPC:
 * quiet, the idle loop (the flame flickers, the eyes blink); a new line, the
 * mouth flaps; happy and thinking hold the cheer and the wink. Decoration
 * only: the bubble's words are the content. Under reduced motion it holds one
 * still frame.
 */
export function SeedHost({ mood = "idle", size = 64, children, className = "" }: SeedHostProps) {
  const reduced = useReducedMotion();
  const hasLine = children != null && children !== false && children !== "";
  const held = seedHeldFrame(mood);
  const talking = useTalking(hasLine ? textOf(children) : "", !reduced && held === null);
  const idling = !reduced && held === null && !talking;

  const [mouthOpen, setMouthOpen] = useState(false);
  useEffect(() => {
    if (!talking) return;
    const id = window.setInterval(() => setMouthOpen((open) => !open), SEED_MOUTH_FLAP_MS);
    return () => {
      window.clearInterval(id);
      setMouthOpen(false);
    };
  }, [talking]);

  const [loopStep, setLoopStep] = useState(0);
  useEffect(() => {
    if (!idling) return;
    const id = window.setTimeout(() => setLoopStep((i) => (i + 1) % HOST_IDLE_LOOP.length), HOST_IDLE_LOOP[loopStep].ms);
    return () => window.clearTimeout(id);
  }, [idling, loopStep]);

  const frame = idling ? HOST_IDLE_LOOP[loopStep].frame : seedFrame(mood, talking && mouthOpen);
  const scale = Math.max(1, Math.round(size / HOST_GRID.w));
  // The same frame reuses the same element, so React leaves the SVG alone between frames.
  const portrait = useMemo(() => <PixelIcon grid={[...HOST_GRIDS[frame]]} palette={HOST_PALETTE} scale={scale} className={styles.portrait} />, [frame, scale]);

  return (
    <div className={`${styles.host} ${className}`} data-mood={mood} data-frame={frame}>
      {portrait}
      {hasLine ? (
        <div className={styles.bubble}>
          <p className={styles.bubbleText}>{children}</p>
        </div>
      ) : null}
    </div>
  );
}
