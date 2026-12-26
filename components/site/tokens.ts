/**
 * The public site's look as values, for inline styles and canvas drawing.
 * CSS should use the variables in components/site/site.css instead; both
 * hold the same values (a test keeps them in step).
 */

export const SITE_COLOR = {
  ink: "#080811",
  inkRaised: "#14141c",
  raised: "#252630",
  paper: "#f5f5f7",
  secondary: "#c8c9d2",
  muted: "#999baa",
  hair: "rgba(255, 255, 255, 0.1)",
  panel: "#14141c",
  accent: "#9ebcff",
  accentInk: "#10111a",
  rim: "#9ebcff",
  amber: "#9ebcff",
  amberHover: "#b9cfff",
  orange: "#ff6c2f",
  pink: "#ff48b0",
  yellow: "#ffe800",
  blue: "#0078bf",
} as const;

export type SiteColor = keyof typeof SITE_COLOR;

const cssName = (key: string) => `--site-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/** `var(--site-…)` for a colour, so inline styles follow the stylesheet. */
export function siteVar(key: SiteColor): string {
  return `var(${cssName(key)})`;
}

export const SITE_CSS_VARS = Object.fromEntries(
  Object.keys(SITE_COLOR).map((key) => [key, cssName(key)]),
) as Record<SiteColor, string>;
