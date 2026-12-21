import "./site.css";

import type { ReactNode } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";
import { getHomeLead, leadCta, type HomeLead } from "@/lib/content/home-lead";
import { SiteFooter } from "./SiteFooter";
import { SiteNav } from "./SiteNav";
import { SiteStars } from "./SiteStars";

/**
 * The one header and footer every public page wears, on SHIFT High's night.
 * Pages pass `src` (where the visitor is, for the nav button's UTM tags).
 * The header floats (glass pill and circle, no bar). `underNav` is for a page
 * whose first screen runs under it (home, /about); every other page starts
 * below it.
 */
export function SiteChrome({
  src,
  children,
  lead = getHomeLead(),
  underNav = false,
  stars = false,
  className = "",
}: {
  src: string;
  children: ReactNode;
  lead?: HomeLead;
  underNav?: boolean;
  /** The drifting star field behind the page (SiteStars). */
  stars?: boolean;
  className?: string;
}) {
  return (
    <div data-site-chrome className={`site-shell ${highAnuphan.variable} relative antialiased ${className}`}>
      {stars && <SiteStars />}
      <SiteNav cta={leadCta(lead, src, "nav")} />
      <div id="site-content" tabIndex={-1} className="outline-none" style={underNav ? undefined : { paddingTop: "var(--site-nav-h)" }}>
        {children}
      </div>
      <SiteFooter />
    </div>
  );
}
