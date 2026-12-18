import type { ReactNode } from "react";

import { ELEMENT_CHAPTERS, type ElementKey } from "@/components/hackathon/elemental/media";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import type { CSSProperties } from "react";

import { SiteChrome } from "@/components/site/SiteChrome";
import { SiteSky } from "@/components/site/SiteSky";

/**
 * The gallery in the site's one look (components/site): the shared header
 * and footer, ink ground, Kodchasan headings and hairlines.
 */
export function GalleryShell({ children, underNav = false }: { children: ReactNode; underNav?: boolean }) {
  return (
    <SiteChrome src="gallery" underNav={underNav}>
      <main className="pb-20">{children}</main>
    </SiteChrome>
  );
}

const HERO_HORIZON = "clamp(260px, 36svh, 320px)";

/** The top of the gallery on the dawn sky (pass `underNav` to GalleryShell). */
export function GalleryHero({ count }: { count: number }) {
  return (
    <section className="relative overflow-hidden" style={{ "--horizon": HERO_HORIZON } as CSSProperties}>
      <SiteSky />
      <div className="site-wrap relative">
        <div className="flex flex-col justify-start pt-24 sm:pt-28" style={{ minHeight: HERO_HORIZON }}>
          <h1 className="site-display">ผลงาน Elemental</h1>
        </div>
        <div className="pb-10 pt-6 sm:pb-14">
          <p className="site-body site-muted max-w-xl">ผลงานของทีมที่แก้ปัญหาสิ่งแวดล้อมตามธาตุ น้ำ ดิน ลม ไฟ และอีเธอร์</p>
          {count > 0 && (
            // NEW COPY for Big
            <p className="site-muted mt-2 text-[15px]">ทั้งหมด {count} ชิ้น</p>
          )}
        </div>
      </div>
    </section>
  );
}

export function elementColor(key: ElementKey | null): string {
  return (key && ELEMENT_CHAPTERS.find((c) => c.key === key)?.color) || EL.smoke;
}

export function elementTh(key: ElementKey | null): string | null {
  return key ? (ELEMENTAL.elements.find((e) => e.key === key)?.th ?? null) : null;
}

export function elementEn(key: ElementKey | null): string | null {
  return key ? (ELEMENTAL.elements.find((e) => e.key === key)?.en ?? null) : null;
}

/** A small dot in the element's colour and its Thai name, for cards and project pages. */
export function ElementTag({ element, withEnglish = false }: { element: ElementKey | null; withEnglish?: boolean }) {
  if (!element) return null;
  return (
    <span className="site-muted inline-flex items-center gap-2 text-[15px]">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: elementColor(element) }} aria-hidden="true" />
      {withEnglish ? `${elementTh(element)} · ${elementEn(element)}` : elementTh(element)}
    </span>
  );
}

/** "ทีม X", without doubling a name that already starts with ทีม. */
export function teamLabel(name: string): string {
  return /^ทีม/.test(name.trim()) ? name.trim() : `ทีม ${name.trim()}`;
}
