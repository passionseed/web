import type { Metadata } from "next";

import { ShiftPageView } from "@/components/shift/ShiftPageView";
import { ShiftTopBar } from "@/components/shift/ShiftTopBar";
import alumni from "@/components/shift/alumni/alumni.module.css";
import { ShiftHighInterestForm } from "@/components/shift/high/ShiftHighInterestForm";
import local from "@/components/shift/high/shiftHigh.module.css";
import { ShiftNextCosmos } from "@/components/shift/next/ShiftNextHero";
import { ShiftNextLight } from "@/components/shift/next/ShiftNextLight";
import space from "@/components/shift/next/shiftNext.module.css";
import { SHIFT_HIGH_INTEREST_PATH } from "@/lib/shift/highInterest";

/**
 * /shift/high: the "interested in SHIFT High" form behind the QR on the
 * SHIFT High slide. Public and short: people arrive on a phone and leave five
 * answers. What SHIFT High is lives on /shift/alumni.
 */

export const metadata: Metadata = {
  title: "SHIFT High | ลงชื่อสนใจ",
  description: "สนใจ SHIFT High ทิ้งชื่อและช่องทางติดต่อไว้ ทีม PassionSeed จะติดต่อกลับ",
  alternates: { canonical: SHIFT_HIGH_INTEREST_PATH },
  // A form for people in the room, not a page to find by search.
  robots: { index: false },
};

export default function ShiftHighInterestPage() {
  return (
    <div className={`${space.page} font-bai-jamjuree antialiased`} lang="th">
      <ShiftNextCosmos />
      <ShiftNextLight />
      <ShiftPageView pagePath={SHIFT_HIGH_INTEREST_PATH} />

      <ShiftTopBar back={{ href: "/shift/alumni", label: "SHIFT High" }} />
      <main className={local.main}>
        <header className={local.head}>
          <div className={`${space.wordmark} ${alumni.wordmark} ${local.wordmark}`} aria-hidden="true">
            <span className={space.wordmarkText}>SHIFT</span>&nbsp;<span className={alumni.high}>High</span>
          </div>
          <h1 className={local.title}>
            <span className="sr-only">SHIFT High: </span>
            สนใจ SHIFT High ลงชื่อไว้ได้เลย
          </h1>
          <p className={local.lede}>กรอก 5 ข้อนี้ แล้วทีม PassionSeed จะติดต่อกลับ</p>
        </header>

        <div className={`${space.glass} ${local.panel}`} data-glass>
          <ShiftHighInterestForm />
        </div>
      </main>
    </div>
  );
}
