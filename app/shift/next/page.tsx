import type { Metadata } from "next";
import { ArrowDown } from "lucide-react";

import { MetaPixel } from "@/components/shift/MetaPixel";
import { ShiftPhoto } from "@/components/shift/ShiftSub";
import {
  DealSection,
  FaqSection,
  FlightPlanSection,
  OutcomeSection,
  ProofSection,
  ReserveSection,
  WhySection,
} from "@/components/shift/next/ShiftNextSections";
import styles from "@/components/shift/shiftSub.module.css";
import { SiteChrome } from "@/components/site/SiteChrome";
import { HOME_SHIFT_NEXT } from "@/lib/content/home";
import { bangkokToday } from "@/lib/content/shift-cohort";
import { MIN_BUILDERS, NEXT_ROUND_NAME, PITCH } from "@/lib/content/shift-next";

/**
 * /shift/next: the free waiting list for the next SHIFT round. It has a number but no
 * date yet. People mark when they are free; the round opens on the first
 * 7-day window that MIN_BUILDERS people share. The page opens with why SHIFT
 * exists and keeps how it works for the end, next to the form.
 */

export const metadata: Metadata = {
  title: `${NEXT_ROUND_NAME} | ลงชื่อช่วงที่ว่าง เปิดรอบเมื่อคนครบ`,
  description: `เลือกช่วงที่ว่าง 7 เย็นติดกัน ช่วงไหนมีคนครบ ${MIN_BUILDERS} คน เราเปิด ${NEXT_ROUND_NAME} รอบนั้น ลงมือสร้างของจริง แล้วชวนคนนอกมาลองใช้ พร้อมพอร์ต 1 หน้า ลงชื่อฟรี ยังไม่ต้องจ่าย`,
  alternates: { canonical: "/shift/next" },
  openGraph: {
    title: `${NEXT_ROUND_NAME} | เปิดเมื่อคนพร้อม`,
    description: `เลือกช่วงที่ว่าง ครบ ${MIN_BUILDERS} คนเปิดรอบ ลงชื่อฟรี`,
    url: "https://www.passionseed.org/shift/next",
    type: "website",
  },
};

/** The pickable calendar starts a week from today in Bangkok. */
export const revalidate = 3600;

export default function ShiftNextPage() {
  const today = bangkokToday();

  return (
    <SiteChrome src="shift-next" stars underNav>
      <div className={styles.page} lang="th">
        <MetaPixel
          pagePath="/shift/next"
          viewContent={{ content_name: "SHIFT next" }}
        />
        <main className="site-wrap">
          <div className="site-first">
            <ShiftPhoto id="02" />
            <div className="site-first-copy">
              <h1 className={`site-first-title ${styles.long}`}>
                <span className="sr-only">{NEXT_ROUND_NAME}: </span>
                {PITCH.headline[0]}
                <br />
                {PITCH.headline[1]}
              </h1>
              <p className="site-first-line">{PITCH.lede}</p>
              <div className={styles.actions}>
                <a href="#reserve" className="site-button w-full sm:w-auto">
                  <span>เลือกช่วงที่ว่าง</span>
                  <ArrowDown size={18} aria-hidden="true" />
                </a>
              </div>
              <p className="site-first-line">
                {HOME_SHIFT_NEXT.status} · {HOME_SHIFT_NEXT.free}
              </p>
            </div>
          </div>

          <WhySection />
          <ProofSection />
          <OutcomeSection />
          <FlightPlanSection />
          <DealSection />
          <ReserveSection today={today} />
          <FaqSection />
        </main>
      </div>
    </SiteChrome>
  );
}
