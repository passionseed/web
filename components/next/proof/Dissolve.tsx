"use client";

import { useEffect, useRef } from "react";

const CELL = 3;
const ROWS = 26;

/** The same grain in the same spot every time, so the edge never shimmers. */
function grain(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * The picture breaking up into the paper under it: pieces of one to four cells, along
 * an edge that wanders, so no two parts of it let go at the same height.
 */
function draw(canvas: HTMLCanvasElement, width: number, paper: string): void {
  const cols = Math.ceil(width / CELL);
  canvas.width = cols;
  canvas.height = ROWS;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = paper;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const wander = 0.16 * Math.sin(x / 9.3) + 0.11 * Math.sin(x / 4.1 + 2) + 0.07 * Math.sin(x / 23 + 5);
      const depth = (y + 1) / ROWS + wander;
      const size = 1 + Math.floor(grain(Math.floor(x / 4), Math.floor(y / 4), 3) * 4);
      const piece = grain(Math.floor(x / size), Math.floor(y / size), size);
      if (piece < (depth - 0.18) ** 1.7 * 1.75 || y >= ROWS - 1) ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function Dissolve({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const paint = () => draw(canvas, canvas.clientWidth, getComputedStyle(canvas).getPropertyValue("--nx-paper").trim() || "#f3ebdc");
    paint();
    const watch = new ResizeObserver(paint);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, []);
  return <canvas ref={ref} className={className} style={{ height: ROWS * CELL, imageRendering: "pixelated" }} aria-hidden="true" />;
}
