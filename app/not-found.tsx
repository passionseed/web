import type { Metadata } from "next";
import Link from "next/link";

import { Wordmark } from "@/components/brand/Wordmark";

export const metadata: Metadata = { title: "ไม่พบหน้านี้" };

const LINK = "flex min-h-12 items-center justify-center rounded-full px-6 text-base font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#faf8f4]";
const QUIET_LINK = `${LINK} border border-[#faf8f4]/40 text-[#faf8f4] hover:border-[#faf8f4]`;

/**
 * Any address that leads nowhere. It sets its own colours: Next's default is black
 * text, which was invisible on our dark background and looked like a crash.
 */
export default function NotFound() {
  return (
    <main
      className="grid min-h-svh place-items-center bg-[#17131a] px-6 py-24 text-[#faf8f4]"
      style={{ fontFamily: "var(--font-bai-jamjuree), sans-serif" }}
    >
      <div className="w-full max-w-sm">
        <Wordmark className="text-3xl" />
        <h1 className="mt-10 text-3xl font-medium leading-snug" style={{ fontFamily: "var(--font-kodchasan), sans-serif" }}>
          ไม่พบหน้านี้
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#e8e3d9]">ลิงก์อาจพิมพ์ผิด หรือถูกตัดตอนส่งต่อ ลองไปต่อจากตรงนี้ได้เลย</p>
        <nav aria-label="ไปหน้าอื่น" className="mt-8 grid gap-3">
          <Link href="/" prefetch={false} className={`${LINK} bg-[#faf8f4] text-[#17131a] hover:bg-white`}>
            หน้าแรก
          </Link>
          <Link href="/shift-high" prefetch={false} className={QUIET_LINK}>
            SHIFT High
          </Link>
          <Link href="/hackathon/elemental/gallery" prefetch={false} className={QUIET_LINK}>
            ผลงานจาก Elemental
          </Link>
        </nav>
      </div>
    </main>
  );
}
