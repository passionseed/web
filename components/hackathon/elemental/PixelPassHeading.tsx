"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { EL, EL_FIRE } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENT_ICON_COLOR, ELEMENT_ICON_ROWS, type ElementIconKey } from "@/components/hackathon/poster/elemental/element-icons";
import { blockThresholds, bucketCells, passFrames, seedFromKey } from "@/components/hackathon/poster/elemental/pixel-dissolve";

import styles from "./pixel-pass.module.css";

export type PixelPassPalette = "fire" | "cyan" | "earth";

/** Brand tokens only, hottest first, so the pass reads as the poster's corruption. */
export const PIXEL_PASS_PALETTES: Record<PixelPassPalette, readonly string[]> = {
  fire: EL_FIRE,
  cyan: [EL.toxicCyan, EL.toxicGreen, EL.aetherLilac, EL.toxicCyan],
  earth: [EL.toxicRust, EL.toxicYellow, EL.burnt, EL.ash],
};

/** Four stepped frames of 80ms (pixel-pass.module.css). */
export const PASS_FRAMES = 4;
/** Each frame covers at most this share of the heading. */
export const PASS_COVER = 0.3;
/** When the heading is this much in view, the pass plays (once). */
const IN_VIEW = 0.4;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** One SVG path per frame and colour: a few elements, however many cells. */
export type PassLayer = { frame: number; fill: string; d: string };

/**
 * The pass's cells for a box of cols x rows cells: frame by frame, the cells
 * that frame shows (passFrames), each in a seeded palette colour, merged into
 * one path per colour.
 */
export function passLayers(id: string, cols: number, rows: number, palette: readonly string[]): PassLayer[] {
  const count = cols * rows;
  if (count <= 0 || palette.length === 0) return [];
  const colour = blockThresholds(count, seedFromKey(`${id}:colour`));
  return passFrames(count, id, { frames: PASS_FRAMES, cover: PASS_COVER }).flatMap((cells, frame) => {
    const paths = palette.map(() => "");
    for (const i of cells) {
      const c = Math.min(palette.length - 1, Math.floor(colour[i] * palette.length));
      paths[c] += `M${i % cols} ${Math.floor(i / cols)}h1v1h-1z`;
    }
    return palette.flatMap((fill, c) => (paths[c] ? [{ frame, fill, d: paths[c] }] : []));
  });
}

type Grid = { cols: number; rows: number; cell: number };

/**
 * Wraps the text inside an existing heading (the heading keeps its tag and
 * styles) and runs one pixel pass over it the first time it is 40% in view:
 * four stepped 80ms frames of pixels in the palette, each covering at most 30%
 * of the text, then nothing. The real text is never changed; the pixels are an
 * absolute, aria-hidden layer, so nothing shifts. Reduced motion: no layer.
 *
 *   <h2 className="..."><PixelPassHeading id="steps" palette="fire">ทำอะไรบ้าง</PixelPassHeading></h2>
 */
export function PixelPassHeading({ id, palette, children, className }: { id: string; palette: PixelPassPalette; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [grid, setGrid] = useState<Grid | null>(null);
  const [run, setRun] = useState(false);
  const [done, setDone] = useState(false);

  // Measure once: the box and the cell size (an eighth of the font size).
  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion() || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      observer.disconnect();
      const fontSize = parseFloat(getComputedStyle(node).fontSize);
      const cell = Math.max(2, Math.round((Number.isFinite(fontSize) ? fontSize : 16) * 0.125));
      // floor, so the layer never reaches past the text's box (no sideways scroll at the edge).
      setGrid({ cols: Math.floor(width / cell), rows: Math.floor(height / cell), cell });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Play once, the first time it is 40% in view.
  useEffect(() => {
    const node = ref.current;
    if (!node || !grid || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          setRun(true);
        }
      },
      { threshold: IN_VIEW },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [grid]);

  const layers = grid && !done ? passLayers(id, grid.cols, grid.rows, PIXEL_PASS_PALETTES[palette]) : [];

  return (
    <span ref={ref} className={className ? `${styles.root} ${className}` : styles.root} data-run={run ? "" : undefined}>
      {children}
      {grid && layers.length ? (
        <svg
          aria-hidden="true"
          focusable="false"
          className={styles.overlay}
          width={grid.cols * grid.cell}
          height={grid.rows * grid.cell}
          viewBox={`0 0 ${grid.cols} ${grid.rows}`}
          shapeRendering="crispEdges"
          // The last frame ending takes the layer out of the page.
          onAnimationEnd={(e) => {
            if ((e.target as Element).getAttribute("data-f") === String(PASS_FRAMES - 1)) setDone(true);
          }}
        >
          {Array.from({ length: PASS_FRAMES }, (_, f) => (
            <g key={f} data-f={f}>
              {layers
                .filter((l) => l.frame === f)
                .map((l, i) => (
                  // A palette can repeat a colour to weight it, so the colour alone isn't a unique key.
                  <path key={i} d={l.d} fill={l.fill} />
                ))}
            </g>
          ))}
        </svg>
      ) : null}
    </span>
  );
}

const ICON_ORDER: readonly ElementIconKey[] = ["earth", "water", "air", "fire", "aether"];

/**
 * The five element icons for the "โจทย์ 5 ธาตุ" header, pixelling in over the
 * same 320ms as the heading's pass (four 80ms frames, once at 40% in view).
 * The server draws them whole, so they show without JS; reduced motion leaves
 * them whole. Decorative: aria-hidden (the element names are in the chapters).
 */
export function PixelPassIcons({ size = 18, gap = 10, className }: { size?: 9 | 18 | 27 | 36; gap?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [armed, setArmed] = useState(false);
  const [run, setRun] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;
    // Already on screen at mount (an #elements link, a restored scroll): leave the icons whole
    // rather than blink them off and back in.
    if (node.getBoundingClientRect().top < window.innerHeight) return;
    setArmed(true);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          setRun(true);
        }
      },
      { threshold: IN_VIEW },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={className ? `${styles.icons} ${className}` : styles.icons}
      style={{ gap }}
      data-armed={armed ? "" : undefined}
      data-run={run ? "" : undefined}
    >
      {ICON_ORDER.map((el) => (
        <IconFrames key={el} el={el} size={size} />
      ))}
    </span>
  );
}

/** One 9x9 element icon with its cells split into the four frames (bucketCells). */
function IconFrames({ el, size }: { el: ElementIconKey; size: number }) {
  const cells = ELEMENT_ICON_ROWS[el].flatMap((row, y) => Array.from(row).flatMap((c, x) => (c === "#" ? [{ x, y }] : [])));
  const frameOf = bucketCells(cells.length, `icon-${el}`, PASS_FRAMES);
  // Aether is "half there", as on the poster: lilac and violet at uneven strengths.
  const fill = (i: number) => (el === "aether" ? (i % 3 === 0 ? EL.aetherLilac : EL.aetherViolet) : ELEMENT_ICON_COLOR[el]);
  const opacity = (i: number) => (el === "aether" ? [1, 0.55, 0.8, 0.4][i % 4] : undefined);
  return (
    <svg width={size} height={size} viewBox="0 0 9 9" shapeRendering="crispEdges" style={{ display: "block", flex: "none" }}>
      {Array.from({ length: PASS_FRAMES }, (_, f) => (
        <g key={f} data-f={f}>
          {cells.map(({ x, y }, i) => (frameOf[i] === f ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill(i)} opacity={opacity(i)} /> : null))}
        </g>
      ))}
    </svg>
  );
}
