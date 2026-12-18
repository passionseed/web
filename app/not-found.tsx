import type { Metadata } from "next";
import Link from "next/link";

import { SiteChrome } from "@/components/site/SiteChrome";
import { SiteSky } from "@/components/site/SiteSky";
import { GALLERY_HREF } from "@/lib/content/site";

export const metadata: Metadata = { title: "ไม่พบหน้านี้ | PassionSeed", robots: { index: false } };

/** Any address that doesn't exist, in the site's look with its header and footer. */
export default function NotFound() {
  return (
    <SiteChrome src="not-found" underNav>
      <main className="relative overflow-hidden" style={{ ["--horizon" as string]: "clamp(260px, 34svh, 320px)" }} lang="th">
        <SiteSky />
        <div className="site-wrap relative flex min-h-[100svh] flex-col justify-start pb-16 pt-[calc(var(--horizon)+1.5rem)]">
          {/* NEW COPY for Big */}
          <h1 className="site-display">ไม่พบหน้านี้</h1>
          {/* NEW COPY for Big */}
          <p className="site-body site-muted mt-3 max-w-md">ลิงก์อาจพิมพ์ผิด หรือหน้านี้ย้ายไปแล้ว</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="site-button">
              กลับหน้าแรก
            </Link>
            <Link href={GALLERY_HREF} className="site-button-ghost">
              ดูผลงาน Hackathon
            </Link>
          </div>
        </div>
      </main>
    </SiteChrome>
  );
}
