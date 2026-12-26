import "./gallery.css";

import type { ReactNode } from "react";

import type { ElementKey } from "@/components/hackathon/elemental/media";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { SiteChrome } from "@/components/site/SiteChrome";

/** The gallery on the site's night, with its one header and footer. */
export function GalleryShell({ children }: { children: ReactNode }) {
  return (
    <SiteChrome src="gallery" stars>
      <main lang="th">{children}</main>
    </SiteChrome>
  );
}

/** The name of the page and how much there is to see. The pictures do the rest. */
export function GalleryHero({ count }: { count: number }) {
  return (
    <div className="site-wrap pb-5 pt-8 lg:pb-8 lg:pt-14">
      <h1 className="site-first-title">ผลงาน Elemental</h1>
      {count > 0 && <p className="site-first-line gallery-count">{count} โปรเจกต์</p>}
    </div>
  );
}

export function elementTh(key: ElementKey | null): string | null {
  return key ? (ELEMENTAL.elements.find((e) => e.key === key)?.th ?? null) : null;
}

/** "ทีม X", without doubling a name that already starts with ทีม. */
export function teamLabel(name: string): string {
  return /^ทีม/.test(name.trim()) ? name.trim() : `ทีม ${name.trim()}`;
}
