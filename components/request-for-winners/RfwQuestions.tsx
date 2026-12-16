import Link from "next/link";
import type { ReactNode } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { RFW, priceLine } from "./facts";
import { HostSeed } from "./HostSeed";
import { BODY_FONT, SectionTitle, TEXT_LINK } from "./parts";

type Question = { key: string; q: string; a: ReactNode };

/** What students and parents ask before paying. Every answer comes from facts.ts or the brain's decision log. */
export function questions(): Question[] {
  const price = priceLine(RFW.priceBaht);
  return [
    {
      key: "who",
      q: "ใครสมัครได้",
      a: (
        <>
          นักเรียนที่เคยชนะการแข่งขัน ชนะรายการไหนก็สมัครได้ ไม่จำเป็นต้องเป็นรายการของ PassionSeed
          {RFW.proofTh && <> หลักฐานที่ใช้สมัคร: {RFW.proofTh}</>}
        </>
      ),
    },
    {
      key: "get",
      q: "ได้อะไรบ้าง",
      a: `เวลา ${RFW.weeks} สัปดาห์เพื่อทำผลงานให้เป็นธุรกิจจริง เช็กอินกับทีมทุกสัปดาห์ และเวที Demo Day${RFW.demoDayTh ? ` ที่ได้${RFW.demoDayTh}` : ""}`,
    },
    {
      key: "pay",
      q: "จ่ายยังไง",
      a: (
        <>
          {price} ตลอด {RFW.weeks} สัปดาห์ {RFW.payTh} กรอกชื่อกับเบอร์ สแกน QR แล้วอัปโหลดสลิปบนเว็บนี้ ทีมตรวจสลิปแล้วส่งลิงก์เข้า
          Discord ให้ทาง LINE
        </>
      ),
    },
    {
      key: "elemental",
      q: "ทีมที่ได้รางวัลจาก Elemental Hackathon ต้องจ่ายไหม",
      a: (
        <>
          ไม่ต้องจ่าย ทีมที่ได้รางวัลเข้าร่วมฟรี{" "}
          <a href={RFW.lineUrl} data-rfw-cta="winner_line" target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
            ทักทีมทาง LINE @passionseed
          </a>
        </>
      ),
    },
    {
      key: "parents",
      q: "ผู้ปกครองดูรายละเอียดได้ที่ไหน",
      a: (
        <>
          ทุกการพูดคุยอยู่ในพื้นที่ของทีมที่ทุกคนในทีมเห็น ไม่มีแชตส่วนตัวระหว่างผู้ใหญ่กับนักเรียน{" "}
          <Link href="/request-for-winners/parent" data-rfw-cta="parent_page" className={TEXT_LINK}>
            รายละเอียดสำหรับผู้ปกครอง
          </Link>
        </>
      ),
    },
    {
      key: "ask",
      q: `นอกจาก ${price} PassionSeed ขออะไรอีกไหม`,
      a: "เล่าประสบการณ์ของคุณให้คนอื่นฟัง และช่วยบอกต่อ PassionSeed",
    },
    {
      key: "money",
      q: "เงินจาก Elemental ไปไหน",
      a: (
        <>
          เราไม่เก็บกำไรจาก Elemental Hackathon ค่าสมัครที่เหลือหลังหักค่าจัดงาน นำมาจัด {RFW.name} ทั้งหมด
          และเงินจากผู้สนับสนุนใช้เป็นเงินรางวัลและจัดโครงการนี้{" "}
          <Link href="/hackathon/elemental/sponsor" data-rfw-cta="sponsor" className={TEXT_LINK}>
            ดูข้อเสนอสำหรับผู้สนับสนุน
          </Link>
        </>
      ),
    },
  ];
}

/** The answers, folded: one line each, so the way down to the form stays short. */
export function RfwQuestions() {
  return (
    <section data-rfw-section="questions" className="py-16 sm:py-24">
      <style>{`.rfw-q summary::-webkit-details-marker{display:none}.rfw-q[open] .rfw-plus{transform:rotate(45deg)}`}</style>
      <div className="mx-auto grid max-w-6xl gap-8 px-5 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16">
        <div className="flex items-end justify-between lg:flex-col lg:items-start lg:justify-start lg:gap-10">
          <SectionTitle>ถามก่อนสมัคร</SectionTitle>
          <HostSeed />
        </div>
        <div className="border-t border-[#f3efe6]/20">
          {questions().map(({ key, q, a }, i) => (
            <details key={key} open={i === 0} className="rfw-q border-b border-[#f3efe6]/20">
              <summary
                className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-3 text-lg text-[#faf8f4] hover:text-[#ffd57a] sm:text-xl"
                style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}
              >
                {q}
                <span aria-hidden="true" className="rfw-plus shrink-0 text-2xl leading-none text-[#ffd57a] transition-transform duration-200">
                  +
                </span>
              </summary>
              <p className="max-w-2xl pb-6 pr-10 text-base leading-relaxed text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
                {a}
              </p>
            </details>
          ))}
          <p className="pt-6 text-base text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
            ยังไม่แน่ใจว่าเหมาะไหม?{" "}
            <a href="#talk" data-rfw-cta="questions_talk" className={TEXT_LINK}>
              คุยกับทีมก่อน
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
