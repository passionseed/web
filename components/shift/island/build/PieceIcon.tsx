"use client";

import { useEffect, useRef } from "react";

import { PALETTE } from "@/bot/assets/island/sprites";
import { closeupArt } from "@/lib/shift-island/build-art";
import type { BuildPieceKey } from "@/lib/shift-island/builds";

import styles from "./build.module.css";

/** Box every icon is drawn in, in sprite pixels: the widest and tallest close-up piece. */
const BOX = { w: 16, h: 20 };

/**
 * One piece as the close-up draws it, at a level, on a small pixelated
 * canvas: bottom-aligned in a fixed box so a row of tiles lines up.
 * Decorative (the tile's text names it). Draws nothing without a 2D canvas.
 */
export function PieceIcon({ piece, level, scale = 2 }: { piece: BuildPieceKey; level: number; scale?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const context = element && typeof element.getContext === "function" ? element.getContext("2d") : null;
    if (!context) return;
    const art = closeupArt(piece, level);
    const image = context.createImageData(BOX.w, BOX.h);
    const x0 = Math.floor((BOX.w - (art[0]?.length ?? 0)) / 2);
    const y0 = BOX.h - art.length;
    art.forEach((line, j) => {
      for (let i = 0; i < line.length; i++) {
        const hex = PALETTE[line[i]];
        if (!hex || line[i] === ".") continue;
        const n = parseInt(hex.slice(1), 16);
        const o = ((y0 + j) * BOX.w + x0 + i) * 4;
        if (o < 0 || o >= image.data.length) continue;
        image.data[o] = (n >> 16) & 255;
        image.data[o + 1] = (n >> 8) & 255;
        image.data[o + 2] = n & 255;
        image.data[o + 3] = 255;
      }
    });
    context.putImageData(image, 0, 0);
  }, [piece, level]);
  return <canvas ref={canvas} width={BOX.w} height={BOX.h} className={styles.icon} style={{ width: BOX.w * scale }} aria-hidden="true" />;
}
