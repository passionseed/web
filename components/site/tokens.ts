/**
 * The public site's look as values, for inline styles and canvas drawing.
 * CSS should use the variables in components/site/site.css instead; both
 * hold the same values (a test keeps them in step).
 */

export const SITE_COLOR = {
  ink: "#17151c",
  inkRaised: "#221f29",
  paper: "#f2ead9",
  muted: "#c4bcae",
  hair: "rgba(242, 234, 217, 0.12)",
  amber: "#f0bd4a",
  amberHover: "#f8cf6c",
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
