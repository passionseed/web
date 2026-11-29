import type { CSSProperties } from "react";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { GlyphLetter, TITLE_GLYPHS, type GlyphElement } from "@/components/hackathon/poster/elemental/pixel-art";

import styles from "./glyph-title.module.css";

/**
 * When each letter starts turning into its element, in the GIF's story order
 * (scripts/render-elemental-gif.mjs --story): m into e-waste, e into toxic
 * water, l into fire, a into smoke. The first 1200ms show the plain word.
 */
export const GLYPH_START_MS: Record<GlyphElement, number> = { earth: 1200, water: 1480, fire: 1760, air: 2040 };

/** How many stepped frames each glyph pixels in over (70ms apart). */
export const GLYPH_FRAMES = 3;

/**
 * The edition's name for the hero H1, with the four element letters glitching
 * into the poster's pixel glyphs once, then resting in the poster's all-glyph
 * state. Pure CSS (glyph-title.module.css), so it plays before hydration;
 * reduced motion shows the final state. Screen readers get the real word; the
 * visual is aria-hidden. The real letters keep their boxes, so nothing shifts.
 * The default --glyph-lift (0.128em, glyph-title.module.css) is measured for
 * line-height 0.92; at another line-height, tune it with style={{ "--glyph-lift": "…" }}.
 */
export function GlyphTitle({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span className={className ? `${styles.root} ${className}` : styles.root} style={style}>
      <span className="sr-only">{ELEMENTAL.edition}</span>
      <span aria-hidden="true">
        {Array.from(ELEMENTAL.edition).map((ch, i) => {
          const el = TITLE_GLYPHS[i];
          if (!el) return ch;
          return (
            <GlyphLetter
              key={i}
              ch={ch}
              el={el}
              on
              relative
              buckets={GLYPH_FRAMES}
              control="css"
              style={{ "--t": `${GLYPH_START_MS[el]}ms` } as CSSProperties}
            />
          );
        })}
      </span>
    </span>
  );
}
