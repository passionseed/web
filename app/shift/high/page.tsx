import type { Metadata } from "next";

import { ShiftPageView } from "@/components/shift/ShiftPageView";
import { ShiftHighInterestForm } from "@/components/shift/high/ShiftHighInterestForm";
import local from "@/components/shift/high/shiftHigh.module.css";
import { SiteChrome } from "@/components/site/SiteChrome";
import { RFW } from "@/components/request-for-winners/facts";
import { RfwTracker } from "@/components/request-for-winners/RfwTracker";
import { SHIFT_HIGH_INTEREST_PATH } from "@/lib/shift/highInterest";

/**
 * /shift/high: the "interested in SHIFT High" form behind the QR on the
 * SHIFT High price slide. Public and short: people
 * arrive on a phone and leave five answers. What SHIFT High is lives on
 * /shift/alumni.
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
    <SiteChrome src="shift-high-form" stars>
      <div className={local.page} lang="th">
        <ShiftPageView pagePath={SHIFT_HIGH_INTEREST_PATH} />
        <RfwTracker page="apply" />

        <main className="site-wrap">
          <header className={local.head}>
            <h1 id="high-form-title" className={local.title}>
              สนใจ SHIFT High ลงชื่อไว้ได้เลย
            </h1>
            {RFW.priceBaht !== null && (
              <p className={local.price}>
                <strong>{RFW.priceBaht.toLocaleString("en-US")}</strong> บาท ตลอด {RFW.weeks} สัปดาห์
              </p>
            )}
            {RFW.payTh && <p className={local.priceFor}>{RFW.payTh}</p>}
            <p className={local.lede}>กรอก 5 ข้อนี้ แล้วทีม PassionSeed จะติดต่อกลับ</p>
          </header>
          <section aria-labelledby="high-form-title">
            <ShiftHighInterestForm />
          </section>
        </main>
      </div>
    </SiteChrome>
  );
}
