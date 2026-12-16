import Link from "next/link";

import { trirong } from "@/components/hackathon/elemental/fonts";

import { RFW, maybeThaiDate, priceLine } from "./facts";
import { BODY_FONT, ButtonFace, Fact, GHOST_BUTTON, Headline, Kicker, LINE, MAIN_BUTTON, Row, Section, TEXT_LINK, APPLY_LABEL } from "./parts";
import { RfwTracker } from "./RfwTracker";

/** "฿499 ตลอด 4 สัปดาห์ จ่ายครั้งเดียวผ่าน PromptPay", or null while the price is unknown. */
export function parentPriceLine(): string | null {
  const price = priceLine(RFW.priceBaht);
  if (!price) return null;
  return [price, `ตลอด ${RFW.weeks} สัปดาห์`, RFW.payTh].filter(Boolean).join(" ");
}

/**
 * /request-for-winners/parent: the page a student sends to the parent who
 * pays. Facts only, from facts.ts: when, where, how much, how to pay, and how
 * students are kept safe. No selling lines until Big or a parent gives real ones.
 */
export function RfwParentPage() {
  return (
    <main className={`${trirong.variable} min-h-screen bg-[#0c0d0c]`}>
      <RfwTracker page="parent" />
      <header className="mx-auto max-w-6xl px-5 pb-14 pt-24 sm:px-10 sm:pt-32">
        <Kicker>{RFW.name}</Kicker>
        <Headline>รายละเอียดสำหรับผู้ปกครอง</Headline>
        <p className="mt-8 max-w-2xl text-base leading-relaxed text-[#e8e3d9] sm:text-xl" style={{ fontFamily: BODY_FONT }}>
          บ่มเพาะ {RFW.weeks} สัปดาห์ สำหรับนักเรียนที่เคยชนะการแข่งขัน เอาผลงานนั้นไปทำให้เป็นธุรกิจจริง จบด้วย Demo Day{RFW.demoDayTh && ` ที่ได้${RFW.demoDayTh}`}
        </p>
      </header>

      <Section track="facts">
        <ul className={`border-t ${LINE}`}>
          <Row label="เริ่ม">
            <Fact value={maybeThaiDate(RFW.startsOn)} />
          </Row>
          <Row label="เจอกันวันไหน">
            <Fact value={RFW.scheduleTh} />
          </Row>
          <Row label="ออนไลน์หรือตัวจริง">
            <Fact value={RFW.formatTh} />
          </Row>
          <Row label="Demo Day">
            <Fact value={maybeThaiDate(RFW.demoDayOn)} />
            {RFW.demoDayTh && <span className="block">{RFW.demoDayTh}</span>}
          </Row>
          <Row label="ค่าเข้าร่วม">
            <Fact value={parentPriceLine()} />
          </Row>
          <Row label="จ่ายอย่างไร">กรอกชื่อกับเบอร์ของนักเรียน แล้วสแกน QR PromptPay บนเว็บนี้ อัปโหลดสลิป ทีมตรวจแล้วส่งลิงก์เข้า Discord ให้ทาง LINE</Row>
          {RFW.closesOn && (
            <Row label="ปิดรับสมัคร">
              <Fact value={maybeThaiDate(RFW.closesOn)} />
            </Row>
          )}
        </ul>
      </Section>

      <Section track="safety">
        <ul className={`border-t ${LINE}`}>
          <Row label="ความปลอดภัย">
            ทุกการพูดคุยอยู่ในพื้นที่ของทีมที่ทุกคนในทีมเห็น ไม่มีแชตส่วนตัวระหว่างผู้ใหญ่กับนักเรียน
          </Row>
          <Row label="มีคำถาม">
            <a href={RFW.lineUrl} data-rfw-cta="line" className={TEXT_LINK} target="_blank" rel="noopener noreferrer">
              ถามทีมทาง LINE @passionseed
            </a>
          </Row>
        </ul>
        <div className="mt-12 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <Link
            href="/request-for-winners#pay"
            data-rfw-cta="apply"
            className={MAIN_BUTTON}
            style={{ fontFamily: BODY_FONT }}
          >
            <ButtonFace>{APPLY_LABEL}</ButtonFace>
          </Link>
          <Link href="/request-for-winners#talk" data-rfw-cta="talk" className={GHOST_BUTTON} style={{ fontFamily: BODY_FONT }}>
            คุยกับทีมก่อน
          </Link>
          <Link href="/request-for-winners" data-rfw-cta="info" className={TEXT_LINK} style={{ fontFamily: BODY_FONT }}>
            อ่านรายละเอียดโครงการทั้งหมด
          </Link>
        </div>
      </Section>
    </main>
  );
}
