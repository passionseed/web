/**
 * Colours for parts shared between SHIFT pages (the payment block, form
 * questions, poster icons). They read CSS variables, so a page dresses them
 * by setting --shift-* on its root (components/shift/shiftSub.module.css);
 * anywhere else they fall back to the riso inks.
 */

const RISO_FALLBACK = {
  bg: "#17151c",
  text: "#f2ead9",
  accent1: "#ff6c2f",
  accent2: "#ff48b0",
  accent3: "#ffe800",
  accent4: "#0078bf",
};

const v = (name: string, fallback: string) => `var(--shift-${name}, ${fallback})`;

/** Colour references to use in inline styles on a themed page. */
export const T = {
  bg: v("bg", RISO_FALLBACK.bg),
  text: v("text", RISO_FALLBACK.text),
  accent1: v("accent1", RISO_FALLBACK.accent1),
  accent2: v("accent2", RISO_FALLBACK.accent2),
  accent3: v("accent3", RISO_FALLBACK.accent3),
  accent4: v("accent4", RISO_FALLBACK.accent4),
} as const;

/** Body text at a hex alpha ("99" = 60%), mixed so it follows the theme. */
export function tint(alpha: string): string {
  const pct = Math.round((parseInt(alpha, 16) / 255) * 100);
  return `color-mix(in srgb, ${T.text} ${pct}%, transparent)`;
}
