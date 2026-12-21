/**
 * The public site's look as values, for inline styles and canvas drawing.
 * CSS should use the variables in components/site/site.css instead; both
 * hold the same values (a test keeps them in step).
 */

export const SITE_COLOR = {
  ink: "#070b22",
  inkRaised: "#10152e",
  paper: "#ffffff",
  muted: "#c9c8d2",
  hair: "rgba(255, 255, 255, 0.1)",
  panel: "rgba(13, 12, 18, 0.94)",
  accent: "#ff8fb0",
  rim: "#ff4d7a",
  amber: "#ff8fb0",
  amberHover: "#ffa9c3",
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

/** Paper text at an alpha (0 to 1), for secondary lines. */
export function paperAt(alpha: number): string {
  return `rgba(255, 255, 255, ${alpha})`;
}

/** Class names for the shared type and buttons (defined in site.css). */
export const SITE_CLASS = {
  shell: "site-shell",
  wrap: "site-wrap",
  display: "site-display",
  h2: "site-h2",
  body: "site-body",
  muted: "site-muted",
  link: "site-link",
  button: "site-button",
  ghost: "site-button-ghost",
  toy: "site-button-toy",
} as const;

export const SITE_CSS_VARS = Object.fromEntries(
  Object.keys(SITE_COLOR).map((key) => [key, cssName(key)]),
) as Record<SiteColor, string>;
