import { Check, X } from "lucide-react";

import { SKILL_CARD_ART } from "@/components/shift/poster/grid/skillIcons";
import { ShiftFacts, ShiftRows, ShiftSection } from "@/components/shift/ShiftSub";
import styles from "@/components/shift/shiftSub.module.css";
import { TestimonialQuote } from "@/components/shift/TestimonialQuote";
import { TestimonialReels } from "@/components/shift/TestimonialReels";
import {
  cohortDayCount,
  SHIFT_DAILY_SHOW,
  SHIFT_SDT,
  SHIFT_SKILL_CARDS,
  formatThaiDate,
  priceLabel,
  teamSizeLabel,
  type ShiftCohort,
} from "@/lib/content/shift-cohort";
import { SHIFT_DELIVERABLES } from "@/lib/content/shift-pitch";
import { SHIFT_TESTIMONIAL_GROUPS, SHIFT_TESTIMONIAL_REELS } from "@/lib/content/shift-testimonials";

/** The sections of a round's page, /shift/0 and up. */

const CAMP_POINTS = [
  "นั่งฟังบรรยาย 6 ชั่วโมง และเล่นเกมกลุ่ม",
  "ใบประกาศเข้าร่วมที่เด็กอีก 1,000 คนก็มีเหมือนกัน",
  "พอร์ตสร้างภาพ “ทำสำเร็จ 100%” ซึ่งอาจารย์มองว่าเมค",
];

const SHIFT_POINTS = [
  "ลงมือสร้างตั้งแต่วันแรก ไม่มีสไลด์บรรยาย",
  "ผลงานที่มีคนภายนอกใช้งานจริง พร้อมเมตริกจริง",
  "บันทึกจุดพังและการแก้ปัญหา ซึ่งคือสัญญาณที่แรงที่สุดในสายตาอาจารย์",
];

const TRACKS = [
  {
    title: "Engineering Track",
    small: "Chem Eng / EE / Hardware",
    body: "เปลี่ยนงานคราฟต์งานวิทยาศาสตร์ (เช่น โคมไฟน้ำทะเล หรือ Sensor Board) ให้เป็น Engineering Optimization Study พร้อม voltage logs และ stress-test data จริง",
  },
  {
    title: "Finance & BBA Track",
    small: "Equity Research",
    body: "ก้าวข้าม binary options และ paper trading ไปสู่ 1-Page Equity Research Note & Valuation Model ที่อาจารย์ BBA มองว่าเป็นงานจริง",
  },
  {
    title: "Tech & Product Track",
    small: "Zero-Code Ship",
    body: "ปล่อย micro-tool จาก zero-code stack (Tally / Carrd / Notion) แล้วหาผู้ใช้งานจริง 10-20 คนพร้อม feedback จริง",
  },
];

/** The facts a parent asks. A free round (the pilot) never shows a price, not even "free". */
export function RoundFacts({ cohort }: { cohort: ShiftCohort }) {
  return (
    <section aria-label="สรุป SHIFT" className={styles.section}>
      <ShiftFacts
        facts={[
          { term: "วันที่จัด", value: `${formatThaiDate(cohort.startDate, false)} ถึง ${formatThaiDate(cohort.endDate, false)}` },
          { term: "เวลาทุกเย็น", value: `${cohort.sessionTime} น.` },
          ...(cohort.priceBaht > 0 ? [{ term: "ราคา / คน", value: priceLabel(cohort) }] : []),
          { term: "รับทั้งหมด", value: `${cohort.seats} คน` },
          { term: "ทีม", value: teamSizeLabel(cohort) },
          { term: "คนนอกที่มาลองของ", value: `${cohort.testerTarget} คน` },
        ]}
      />
    </section>
  );
}

/**
 * Live projects a finished round shipped, the featured ones first. Titles
 * only, never names: the builders are minors.
 */
export function RoundShowcase({ cohort }: { cohort: ShiftCohort }) {
  const projects = cohort.showcase ?? [];
  if (!projects.length) return null;
  const sorted = [...projects.filter((p) => p.featured), ...projects.filter((p) => !p.featured)];
  return (
    <ShiftSection id="showcase" title={`${cohort.name} ปล่อยของจริง ${projects.length} ชิ้น`}>
      <ShiftRows
        two
        rows={sorted.map((p) => ({ title: p.title, body: p.pitch, small: p.proof, href: p.url }))}
      />
    </ShiftSection>
  );
}

export function RoundProblem() {
  return (
    <ShiftSection id="problem" title={<>กับดัก &ldquo;พอร์ตเมค&rdquo; ที่กรรมการรู้ทัน</>}>
      <div className={styles.versus}>
        <div className={styles.quiet}>
          <h3>ใบเซอร์ค่ายทั่วไป</h3>
          <ul>
            {CAMP_POINTS.map((point) => (
              <li key={point}>
                <X aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>SHIFT</h3>
          <ul>
            {SHIFT_POINTS.map((point) => (
              <li key={point}>
                <Check aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </ShiftSection>
  );
}

export function RoundSchedule({ cohort }: { cohort: ShiftCohort }) {
  return (
    <ShiftSection id="schedule" title={`${cohortDayCount(cohort)} วัน วันละหนึ่งงาน`}>
      <p className={styles.lede}>ทำวันละ 1 ถึง 2 ชั่วโมง ไม่ต้องลาเรียน ทุกวันมีของต้องส่ง</p>
      <ShiftRows
        rows={cohort.schedule.map((day) => ({
          title: day.title,
          body: day.detail,
          label: (
            <>
              Day {day.day}
              <span>{formatThaiDate(day.date)}</span>
            </>
          ),
        }))}
      />
    </ShiftSection>
  );
}

export function RoundSkills({ cohort }: { cohort: ShiftCohort }) {
  return (
    <ShiftSection id="skills" title="โปรเจกต์ของคุณ ทีมของคุณ สกิลที่คุณเลือก">
      <p className={styles.lede}>
        ทำคนเดียวก็ได้ หรือชวนเพื่อนมาเป็นทีม {teamSizeLabel(cohort)} คุยกับพี่เลี้ยงได้ทั้งวันในห้อง Discord ของทีม
      </p>
      <ShiftRows
        two
        rows={SHIFT_SKILL_CARDS.map((card) => ({
          title: SKILL_CARD_ART[card.title]?.label ?? card.title,
          body: card.detail,
        }))}
      />
      <h3 className={`${styles.sub} mb-3`}>Daily Show ทุกเย็น</h3>
      <ShiftRows rows={SHIFT_DAILY_SHOW.map((beat) => ({ title: beat.label, body: beat.detail }))} />
    </ShiftSection>
  );
}

export function RoundWhy() {
  return (
    <ShiftSection id="why" title="ทำไมถึงเวิร์ก">
      <ShiftRows rows={SHIFT_SDT.map((item) => ({ title: item.title, body: item.detail }))} />
    </ShiftSection>
  );
}

export function RoundTracks() {
  return (
    <ShiftSection id="tracks" title="โปรเจกต์จริงที่ปั้นใน SHIFT">
      <ShiftRows rows={TRACKS} />
    </ShiftSection>
  );
}

export function RoundDeliverables({ cohort }: { cohort: ShiftCohort }) {
  return (
    <ShiftSection id="deliverables" title={`ครบ ${cohortDayCount(cohort)} วัน คุณถือของ 3 ชิ้นนี้ออกไป`}>
      <ShiftRows rows={SHIFT_DELIVERABLES.map((item) => ({ title: item.title, body: item.body }))} />
    </ShiftSection>
  );
}

export function RoundVoices() {
  return (
    <ShiftSection id="voices" title="เสียงจริงจากรุ่นพี่ที่ลงมือสร้าง">
      <TestimonialReels reels={SHIFT_TESTIMONIAL_REELS} />
      {SHIFT_TESTIMONIAL_GROUPS.map((group) => (
        <div key={group.label}>
          <h3 className={`${styles.sub} mb-3`}>{group.label}</h3>
          <div className={styles.quotes}>
            {group.cards.map((card) => (
              <figure key={card.id ?? card.name}>
                <TestimonialQuote card={card} />
                <figcaption>
                  {card.name}
                  <span>{card.meta}</span>
                  {card.shift && <span>{card.shift}</span>}
                  {card.project && (
                    <a href={card.project.url} target="_blank" rel="noopener noreferrer" className="site-link">
                      {card.project.title}
                    </a>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      ))}
      <p className={`${styles.quiet} mt-6 max-w-2xl text-sm leading-relaxed`}>
        จากคำบอกเล่าหลังจบ SHIFT, ฟอร์มประเมินหลังจบกิจกรรม TechSeed #3, #5
        และบันทึกการวิเคราะห์พอร์ตรายบุคคลของ PassionSeed
      </p>
    </ShiftSection>
  );
}
