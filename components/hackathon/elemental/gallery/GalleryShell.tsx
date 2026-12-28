import "./gallery.css";

import type { ReactNode } from "react";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { GlyphTitle } from "@/components/hackathon/elemental/GlyphTitle";
import type { ElementKey } from "@/components/hackathon/elemental/media";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { SiteChrome } from "@/components/site/SiteChrome";
import { staticFile } from "@/lib/media/static-file";

/**
 * Every gallery page in Elemental's own look: the landing's dark earth ground and flame yellow
 * (gallery.css). The header and footer stay the site's. `scene` is for the page that opens with
 * the valley, which runs up under the header.
 */
export function GalleryShell({ children, scene = false }: { children: ReactNode; scene?: boolean }) {
  return (
    <SiteChrome src="gallery" underNav={scene} className={`${trirong.variable} gallery-ground`}>
      <main lang="th">{children}</main>
    </SiteChrome>
  );
}

/** The valley from Elemental's posters with the event's name in the sky, and how much there is to see. */
export function GalleryHero({ count }: { count: number }) {
  return (
    <div className="gallery-scene">
      <picture>
        <source media="(min-width: 768px)" srcSet={staticFile("/hackathon/elemental/media/gallery-valley.webp")} />
        <img
          src={staticFile("/hackathon/elemental/media/gallery-valley-small.webp")}
          alt=""
          width={900}
          height={1038}
          fetchPriority="high"
        />
      </picture>
      <div className="site-wrap">
        <h1 style={{ fontFamily: EL_FONT.display, color: EL.ink }}>
          <span className="gallery-scene-kind">ผลงาน</span>{" "}
          <GlyphTitle className="gallery-scene-name" />
        </h1>
        {count > 0 && <p className="gallery-count">{count} โปรเจกต์</p>}
      </div>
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
