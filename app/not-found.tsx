import type { Metadata } from "next";
import Link from "next/link";

import { SiteChrome } from "@/components/site/SiteChrome";
import { GALLERY_HREF } from "@/lib/content/site";

export const metadata: Metadata = { title: "ไม่พบหน้านี้ | PassionSeed", robots: { index: false } };

/** Any address that leads nowhere: the site's rocket, adrift, and three ways back. */
export default function NotFound() {
  return (
    <SiteChrome src="not-found" underNav stars>
      <main className="site-lost site-wrap" lang="th">
        <div className="site-lost-rocket" aria-hidden="true">
          {/* Lazy: every page carries this one, and an eager picture in it is preloaded everywhere. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized WebP */}
          <img src="/shift-high/scene/rocket-body.webp" alt="" loading="lazy" width={280} height={80} />
        </div>
        <h1 className="site-first-title">ไม่พบหน้านี้</h1>
        <nav aria-label="ไปหน้าอื่น" className="mt-7 flex flex-col items-center gap-3">
          <Link href="/" prefetch={false} className="site-button w-full sm:w-auto">
            หน้าแรก
          </Link>
          <div className="flex gap-6">
            <Link href="/shift-high" prefetch={false} className="site-link">
              SHIFT High
            </Link>
            <Link href={GALLERY_HREF} prefetch={false} className="site-link">
              ผลงานจาก Elemental
            </Link>
          </div>
        </nav>
      </main>
    </SiteChrome>
  );
}
