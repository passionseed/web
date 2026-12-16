"use client";

import Link from "next/link";
import { useEffect } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { RFW } from "./facts";
import { BODY_FONT, ButtonFace, MAIN_BUTTON, APPLY_LABEL } from "./parts";
import { forgetPayUrl } from "./payLink";

/** The way back from a pay link that leads nowhere. Drops the saved copy, so the form stops offering it. */
export function RfwPayLost() {
  useEffect(() => forgetPayUrl(window.location.pathname), []);
  return (
    <main className="grid min-h-screen place-items-center bg-[#17131a] px-5 text-[#faf8f4]">
      <div className="max-w-md" style={{ fontFamily: BODY_FONT }}>
        <h1 className="text-3xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.25 }}>
          ไม่พบลิงก์จ่ายเงินนี้
        </h1>
        <p className="mt-3 text-base text-[#e8e3d9]">ลิงก์อาจถูกตัดตอนส่งต่อ ลองเปิดจากข้อความเดิมอีกครั้ง หรือสมัครใหม่ได้เลย</p>
        <Link href="/request-for-winners#pay" data-rfw-cta="lost_apply" className={`${MAIN_BUTTON} mt-6 w-full`}>
          <ButtonFace>{APPLY_LABEL}</ButtonFace>
        </Link>
        <a href={RFW.lineUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-base text-[#e8e3d9] underline underline-offset-4">
          จ่ายไปแล้ว? ทักทีมทาง LINE @passionseed
        </a>
      </div>
    </main>
  );
}
