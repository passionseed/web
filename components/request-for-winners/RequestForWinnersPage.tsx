import Link from "next/link";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { ShiftNextCosmos } from "@/components/shift/next/ShiftNextHero";
import shiftStyles from "@/components/shift/next/shiftNext.module.css";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { RFW, opensLine } from "./facts";
import { BODY_FONT, LINE, PRIMARY_BUTTON, Row, Section, SectionTitle, TEXT_LINK } from "./parts";
import { RfwHero } from "./RfwHero";
import { RfwCalendar } from "./RfwCalendar";
import { RfwLaunch } from "./rocket/RfwLaunch";
import { RfwQuickForm } from "./RfwQuickForm";
import { RfwSteps } from "./RfwSteps";
import { RfwTracker } from "./RfwTracker";

function ApplyAction({ cta }: { cta: string }) {
  if (RFW.applyUrl) {
    return (
      <a href="#apply" data-rfw-cta={cta} className={PRIMARY_BUTTON} style={{ fontFamily: BODY_FONT, fontWeight: 600 }}>
        สมัคร {RFW.name}
      </a>
    );
  }
  return (
    <p className={`inline-block border ${LINE} px-7 py-4 text-lg text-[#faf8f4]`} style={{ fontFamily: BODY_FONT }}>
      เปิดรับสมัคร {opensLine()}
    </p>
  );
}

/**
 * The form, second on the page: people arrive from a QR or a LINE link and
 * should be able to apply after one screen of context.
 */
function Apply() {
  if (!RFW.applyUrl) return null;
  return (
    <section id="apply" className={`scroll-mt-4 border-t ${LINE} py-20 sm:py-28`} data-rfw-section="apply">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
        <div>
          <SectionTitle>สมัคร</SectionTitle>
          <p className="mt-6 max-w-md text-base leading-relaxed text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
            ทิ้งชื่อกับเบอร์ไว้ ทีม PassionSeed จะติดต่อกลับ
          </p>
        </div>
        <div className={`border ${LINE} p-5 sm:p-8`}>
          <RfwQuickForm />
        </div>
      </div>
    </section>
  );
}

/** Who can apply. Rows the brain hasn't decided yet stay off the page. */
function WhoCanApply() {
  return (
    <Section track="who">
      <SectionTitle>ใครสมัครได้</SectionTitle>
      <ul className={`mt-10 border-t ${LINE}`}>
        <Row label="นักเรียนที่เคยชนะการแข่งขัน">ชนะรายการไหนก็สมัครได้ ไม่จำเป็นต้องเป็นรายการของ PassionSeed</Row>
        {RFW.whichContestsTh && <Row label="รายการที่นับ">{RFW.whichContestsTh}</Row>}
        {RFW.proofTh && <Row label="หลักฐานที่ใช้สมัคร">{RFW.proofTh}</Row>}
        <Row label="ทีมจาก Elemental Hackathon">ผลงานที่ดีที่สุดจาก Elemental ได้ต่อยอดในโครงการนี้</Row>
      </ul>
    </Section>
  );
}

function GiveAndGet() {
  const get = [
    `เวลา ${RFW.weeks} สัปดาห์เพื่อทำผลงานให้เป็นธุรกิจจริง`,
    "เช็กอินกับทีมทุกสัปดาห์",
    "เวที Demo Day เพื่อนำเสนอผลงาน",
  ];
  const ask = ["เล่าประสบการณ์ของคุณให้คนอื่นฟัง", "ช่วยบอกต่อ PassionSeed"];
  const column = (title: string, items: string[], color: string) => (
    <div>
      <h3 className="text-2xl text-[#faf8f4] sm:text-3xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200 }}>
        {title}
      </h3>
      <ul className={`mt-6 border-t ${LINE}`}>
        {items.map((item) => (
          <li key={item} className={`border-b ${LINE} py-4 text-base sm:text-lg`} style={{ fontFamily: BODY_FONT, color }}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section className={`border-t ${LINE} py-20 sm:py-28`} data-rfw-section="give_get">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-14 px-5 sm:px-10 md:grid-cols-2">
        {column("สิ่งที่คุณได้", get, "#faf8f4")}
        {column("สิ่งที่เราขอ", ask, "#e8e3d9")}
      </div>
    </section>
  );
}

/** Where the money goes (Big, 2026-11-22): every baht of Elemental fees left after its costs hosts this. */
function WhereTheMoneyGoes() {
  return (
    <Section track="money">
      <SectionTitle>เงินจาก Elemental ไปไหน</SectionTitle>
      <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
        เราไม่เก็บกำไรจาก Elemental Hackathon ค่าสมัครที่เหลือหลังหักค่าจัดงาน นำมาจัด {RFW.name} ทั้งหมด
        และเงินจากผู้สนับสนุนใช้เป็นเงินรางวัลและจัดโครงการนี้ เพื่อให้ผลงานของผู้ชนะได้ไปต่อจนเป็นธุรกิจจริง
      </p>
      <Link
        href="/hackathon/elemental/sponsor"
        data-rfw-cta="sponsor"
        className={`mt-6 inline-block ${TEXT_LINK}`}
        style={{ fontFamily: BODY_FONT }}
      >
        อยากร่วมสนับสนุน? ดูข้อเสนอสำหรับผู้สนับสนุน
      </Link>
    </Section>
  );
}

function ForParents() {
  return (
    <Section track="parents">
      <SectionTitle>สำหรับผู้ปกครอง</SectionTitle>
      <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
        ทุกการพูดคุยอยู่ในพื้นที่ของทีมที่ทุกคนในทีมเห็น ไม่มีแชตส่วนตัวระหว่างผู้ใหญ่กับนักเรียน
      </p>
      <Link
        href="/request-for-winners/parent"
        data-rfw-cta="parent_page"
        className={`mt-6 inline-block ${TEXT_LINK}`}
        style={{ fontFamily: BODY_FONT }}
      >
        รายละเอียดสำหรับผู้ปกครอง
      </Link>
    </Section>
  );
}

function Closing() {
  return (
    <section className={`border-t ${LINE} py-24 sm:py-32`} data-rfw-section="closing">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 sm:px-10">
        <p
          className="max-w-3xl text-[#faf8f4]"
          style={{ fontFamily: EL_FONT.display, fontSize: "clamp(1.75rem, 4vw, 3rem)", fontWeight: 200, lineHeight: 1.2 }}
        >
          ชนะมาแล้ว อย่าให้ผลงานจบแค่บนเวที
        </p>
        <ApplyAction cta="closing" />
      </div>
    </section>
  );
}

/**
 * /request-for-winners: the public page for students who have won a contest.
 * Same type and colours as the Elemental pages. Every fact comes from
 * ./facts.ts; unknown facts stay off the page instead of saying "soon".
 */
export function RequestForWinnersPage({ now = new Date() }: { now?: Date }) {
  return (
    <main className={`${trirong.variable} ${shiftStyles.page} min-h-screen`}>
      <ShiftNextCosmos />
      <RfwTracker page="info" />
      <RfwHero now={now} />
      <Apply />
      <RfwLaunch />
      <RfwCalendar />
      <RfwSteps />
      <WhoCanApply />
      <GiveAndGet />
      <WhereTheMoneyGoes />
      <ForParents />
      <Closing />
    </main>
  );
}
