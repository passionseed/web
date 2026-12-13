"use client";

import { useCallback, useLayoutEffect, useState, type CSSProperties, type KeyboardEvent, type RefObject } from "react";

import { EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";

/**
 * Pieces the question games share: pixel glyphs drawn from rows of "#",
 * anchors for the lines between nodes, arrow keys for one-of-many picks.
 */

export const display: CSSProperties = { fontFamily: EL_FONT.display, fontWeight: 200 };
export const monoStyle: CSSProperties = { fontFamily: EL_FONT.mono };
export const dim = "rgba(243,239,230,0.08)";
export const faint = "rgba(243,239,230,0.22)";

/** The four quarters of the Elemental orb (the quad key art), three shades each. */
export const ORB_SHADES = {
  air: ["#dfe5e4", "#c9c38f", "#a9b3b6"],
  fire: ["#ffcf6e", "#f2862e", "#d64a1f"],
  water: ["#9fe07a", "#3fb8a2", "#1f7f6a"],
  earth: ["#e0a25a", "#b8662f", "#7f4a24"],
} as const;

/** A pixel drawing from rows of "#" (or a palette: any other character maps through `palette`). */
export function Glyph({
  rows,
  color,
  cell,
  palette,
  className,
  style,
}: {
  rows: readonly string[];
  color: string;
  cell: number;
  palette?: Record<string, string>;
  className?: string;
  style?: CSSProperties;
}) {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  return (
    <svg width={w * cell} height={h * cell} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden="true" className={className} style={{ display: "block", ...style }}>
      {rows.flatMap((row, y) =>
        Array.from(row).map((c, x) => {
          if (c === "." || c === " ") return null;
          const fill = c === "#" ? color : (palette?.[c] ?? color);
          return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />;
        }),
      )}
    </svg>
  );
}

export const PERSON = [".###.", ".###.", "..#..", "#####", "..#..", "..#..", ".#.#.", "#...#"] as const;
export const FLAME = ["...#...", "..##...", "..###.#", ".######", "###.###", "##...##", ".#####."] as const;

/** mulberry32 from a string: the same pattern on every visit. */
export function seeded(seedText: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) h = Math.imul(h ^ seedText.charCodeAt(i), 16777619);
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * Where each `[data-anchor]` child sits inside `container`, kept fresh on
 * resize and whenever `version` changes (a pick, a new node).
 */
export function useAnchors(container: RefObject<HTMLElement | null>, version: string): Record<string, Rect> {
  const [rects, setRects] = useState<Record<string, Rect>>({});
  const measure = useCallback(() => {
    const root = container.current;
    if (!root) return;
    const base = root.getBoundingClientRect();
    const next: Record<string, Rect> = {};
    root.querySelectorAll<HTMLElement>("[data-anchor]").forEach((el) => {
      const r = el.getBoundingClientRect();
      next[el.dataset.anchor as string] = { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
    });
    setRects((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, [container]);
  useLayoutEffect(() => {
    measure();
    const root = container.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, [measure, container, version]);
  return rects;
}

/**
 * Arrow keys for a radiogroup of buttons: move the pick and the focus
 * together (WAI-ARIA radio group). `values` in visual order.
 */
export function radioKeys<T>(values: readonly T[], current: T | undefined, pick: (v: T) => void, group: RefObject<HTMLElement | null>) {
  return (e: KeyboardEvent) => {
    const i = current === undefined ? -1 : values.indexOf(current);
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = Math.min(values.length - 1, i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = Math.max(0, i - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = values.length - 1;
    else return;
    e.preventDefault();
    if (next < 0) next = 0;
    pick(values[next]);
    // After React paints the new pick.
    requestAnimationFrame(() => group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus());
  };
}

/** The focus ring every game uses. */
export const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-offset-2";
export const focusStyle = (offsetBg: string = G.bg): CSSProperties => ({ ["--tw-ring-color" as string]: G.focus, ["--tw-ring-offset-color" as string]: offsetBg });
