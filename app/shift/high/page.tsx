import type { Metadata } from "next";
import Link from "next/link";

import { ShiftPageView } from "@/components/shift/ShiftPageView";
import { ShiftHighInterestForm } from "@/components/shift/high/ShiftHighInterestForm";
import { ShiftHighMesh } from "@/components/shift/high/ShiftHighMesh";
import { highAnuphan, highTrirong } from "@/components/shift/high/fonts";
import local from "@/components/shift/high/shiftHigh.module.css";
import {
  SHIFT_HIGH_ELEMENTAL_PRICE_BAHT,
  SHIFT_HIGH_PRICE_FOR,
  SHIFT_HIGH_PRICE_UNIT,
} from "@/lib/content/shift-high-offer";
import { SHIFT_HIGH_INTEREST_PATH } from "@/lib/shift/highInterest";

/**
 * /shift/high: the "interested in SHIFT High" form behind the QR on the
 * SHIFT High price slide, in that slide's look. Public and short: people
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
    <div className={`${local.page} ${highTrirong.variable} ${highAnuphan.variable} antialiased`} lang="th">
      <ShiftHighMesh />
      <ShiftPageView pagePath={SHIFT_HIGH_INTEREST_PATH} />

      <div className={local.main}>
        <nav className={local.hud} aria-label="PassionSeed" lang="en">
          <Link href="/shift/alumni">SHIFT High</Link>
          <Link href="/">PassionSeed</Link>
        </nav>

        <header className={local.head}>
          <p className={local.kick} lang="en">
            Project Incubation
          </p>
          <p className={local.name} lang="en">
            SHIFT High
          </p>
          <p className={local.price}>
            <span className={local.priceBig}>{SHIFT_HIGH_ELEMENTAL_PRICE_BAHT}</span>
            <span className={local.priceUnit}>{SHIFT_HIGH_PRICE_UNIT}</span>
          </p>
          <p className={local.priceFor}>{SHIFT_HIGH_PRICE_FOR}</p>
        </header>

        <section className={local.panel} aria-labelledby="high-form-title">
          <h1 id="high-form-title" className={local.title}>
            สนใจ SHIFT High ลงชื่อไว้ได้เลย
          </h1>
          <p className={local.lede}>กรอก 5 ข้อนี้ แล้วทีม PassionSeed จะติดต่อกลับ</p>
          <ShiftHighInterestForm />
        </section>
      </div>
    </div>
  );
}
