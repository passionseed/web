import type { Metadata } from "next";
import Link from "next/link";

import { SiteChrome } from "@/components/site/SiteChrome";
import { SiteSky } from "@/components/site/SiteSky";
import { GALLERY_HREF } from "@/lib/content/site";

export const metadata: Metadata = { title: "ไม่พบหน้านี้ | PassionSeed", robots: { index: false } };

/**
 * Any address that leads nowhere, in the site's look with its header and
 * footer (copy and links from #760).
 */
export default function NotFound() {
  return (
    <SiteChrome src="not-found" underNav>
      <main className="relative overflow-hidden" style={{ ["--horizon" as string]: "clamp(260px, 34svh, 320px)" }} lang="th">
        <SiteSky />
        <div className="site-wrap relative flex min-h-[100svh] flex-col justify-start pb-16 pt-[calc(var(--horizon)+1.5rem)]">
          <h1 className="site-display">ไม่พบหน้านี้</h1>
          <p className="site-body site-muted mt-3 max-w-md">ลิงก์อาจพิมพ์ผิด หรือถูกตัดตอนส่งต่อ ลองไปต่อจากตรงนี้ได้เลย</p>
          <nav aria-label="ไปหน้าอื่น" className="mt-8 flex flex-wrap gap-3">
            <Link href="/" prefetch={false} className="site-button">
              หน้าแรก
            </Link>
            <Link href="/shift-high" prefetch={false} className="site-button-ghost">
              SHIFT High
            </Link>
            <Link href={GALLERY_HREF} prefetch={false} className="site-button-ghost">
              ผลงานจาก Elemental
            </Link>
          </nav>
        </div>
      </main>
    </SiteChrome>
  );
}
