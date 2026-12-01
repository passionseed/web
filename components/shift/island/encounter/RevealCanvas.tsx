"use client";

import { useEffect, useRef } from "react";

import type { Clip } from "@/lib/shift-island/encounter-art";

import styles from "./encounter.module.css";

export interface RevealCanvasProps {
  /** The clip to play (lib/shift-island/encounter-art.ts): the same frames the bot's GIF shows. */
  clip: Clip;
  /** Screen pixels per clip pixel: a whole number, so every pixel stays square. */
  scale?: number;
  /** False: show the first frame and wait. */
  playing?: boolean;
  /** Reduced motion: the last frame at once, then onDone. */
  still?: boolean;
  /** The last frame is up (its hold is not waited for). */
  onDone?: () => void;
  /** What the clip shows, for screen readers. */
  label: string;
}

function paint(canvas: HTMLCanvasElement | null, clip: Clip, n: number): void {
  const context = canvas?.getContext("2d");
  const frame = clip.frames[n];
  if (!context || !frame) return;
  const image = context.createImageData(clip.width, clip.height);
  image.data.set(frame.rgba);
  context.putImageData(image, 0, 0);
}

/**
 * Plays an encounter clip on a canvas at its native size, scaled by CSS with
 * hard pixel edges (image-rendering: pixelated): sprite animation, never a
 * blur or a glow. Each frame stays up for its own ms; when the last frame is
 * up it calls onDone. Under reduced motion it shows the last frame at once.
 */
export function RevealCanvas({ clip, scale = 3, playing = true, still = false, onDone, label }: RevealCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const last = clip.frames.length - 1;
    if (still) {
      paint(canvas.current, clip, last);
      done.current?.();
      return;
    }
    paint(canvas.current, clip, 0);
    if (!playing) return;
    let n = 0;
    let timer: number | undefined;
    const step = () => {
      n += 1;
      paint(canvas.current, clip, n);
      if (n >= last) {
        done.current?.();
        return;
      }
      timer = window.setTimeout(step, clip.frames[n].ms);
    };
    timer = window.setTimeout(step, clip.frames[0].ms);
    return () => window.clearTimeout(timer);
  }, [clip, playing, still]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      width={clip.width}
      height={clip.height}
      className={styles.canvas}
      style={{ width: clip.width * scale, height: clip.height * scale }}
    />
  );
}
