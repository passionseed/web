import { ShiftRows, ShiftSection } from "@/components/shift/ShiftSub";
import styles from "@/components/shift/shiftSub.module.css";
import { ShiftNextForm } from "@/components/shift/next/ShiftNextForm";
import form from "@/components/shift/next/nextForm.module.css";
import { SiteAnswers } from "@/components/site/SiteAnswers";
import { SHIFT_COHORT, SHIFT_COHORTS } from "@/lib/content/shift-cohort";
import {
  HOW_IT_WORKS,
  NEXT_FAQS,
  NEXT_ROUND_NAME,
  NOT_FOR_YOU,
  WE_GIVE,
  WHY_ROWS,
  YOU_BRING,
  YOU_GET,
  type DealColumn,
} from "@/lib/content/shift-next";
import { SHIFT_VOICES } from "@/lib/content/shift-voices";

/**
 * The /shift/next sections, in the order a visitor's doubts arrive:
 * why bother, is it real, what do I get, what does it cost me, how to join.
 */

/** Projects past rounds actually shipped, newest round first. */
const PROOF = SHIFT_COHORTS.flatMap((cohort) =>
  (cohort.showcase ?? [])
    .filter((p) => p.featured)
    .map((p) => ({ title: p.title, body: p.pitch, small: `${cohort.name} · ${p.proof}`, href: p.url }))
).slice(0, 3);

const VOICES = [SHIFT_VOICES.kkGrandpa, SHIFT_VOICES.potterIntrovert];

export function WhySection() {
  return (
    <ShiftSection
      id="why"
      title={
        <>
          ใบเซอร์บอกว่าคุณไปอยู่ตรงนั้น
          <br />
          ไม่ได้บอกว่าคุณทำอะไรเป็น
        </>
      }
    >
      <div className={form.compare}>
        <table>
          <thead>
            <tr>
              <td />
              <th scope="col">ค่ายนั่งฟัง</th>
              <th scope="col">SHIFT</th>
            </tr>
          </thead>
          <tbody>
            {WHY_ROWS.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{row.camp}</td>
                <td>{row.shift}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ShiftSection>
  );
}

export function ProofSection() {
  return (
    <ShiftSection id="proof" title="เริ่มจากปัญหาเล็กๆ ที่เห็นเอง">
      <ShiftRows rows={PROOF} />
      <div className={`${styles.quotes} mt-8`}>
        {VOICES.map((voice) => (
          <figure key={voice.quote}>
            <blockquote className="leading-relaxed">“{voice.quote}”</blockquote>
            <figcaption>
              {voice.name}
              <span>{voice.meta}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </ShiftSection>
  );
}

export function OutcomeSection() {
  return (
    <ShiftSection id="outcome" title="7 เย็นต่อมา คุณมีของพวกนี้ติดมือ">
      <ShiftRows two rows={YOU_GET.items.map((item) => ({ title: item.title, body: item.detail }))} />
    </ShiftSection>
  );
}

export function FlightPlanSection() {
  return (
    <ShiftSection id="days" title="7 เย็น จากโจทย์ดิบ ถึงของที่คนนอกใช้ได้">
      <ShiftRows
        rows={SHIFT_COHORT.schedule.map((day) => ({
          title: day.title,
          body: day.detail,
          label: `Day ${day.day}`,
        }))}
      />
    </ShiftSection>
  );
}

function Deal({ column }: { column: DealColumn }) {
  return (
    <div>
      <h3 className={`${styles.sub} mb-3`}>{column.title}</h3>
      <ShiftRows two rows={column.items.map((item) => ({ title: item.title, body: item.detail }))} />
    </div>
  );
}

export function DealSection() {
  return (
    <ShiftSection id="deal" title="ของจริง แลกด้วยแรงจริง">
      <Deal column={YOU_BRING} />
      <Deal column={WE_GIVE} />
      <h3 className={`${styles.sub} mb-3`}>รอบนี้อาจยังไม่ใช่ ถ้า...</h3>
      <ShiftRows rows={NOT_FOR_YOU.map((title) => ({ title }))} />
    </ShiftSection>
  );
}

export function ReserveSection({ today }: { today: string }) {
  return (
    <ShiftSection id="reserve" title={`ลงชื่อ ${NEXT_ROUND_NAME}`}>
      <p className={styles.lede}>
        ลงชื่อฟรี ยังไม่ต้องจ่าย ใช้ไม่ถึง 2 นาที ไม่ต้องล็อกอิน
      </p>
      <div className={form.reserve}>
        <ShiftRows
          rows={HOW_IT_WORKS.map((step, i) => ({ title: `${i + 1}. ${step.title}`, body: step.detail }))}
        />
        <ShiftNextForm today={today} />
      </div>
    </ShiftSection>
  );
}

export function FaqSection() {
  return (
    <ShiftSection id="faq" title="คำถามที่น่าจะสงสัย">
      <SiteAnswers rows={NEXT_FAQS} />
    </ShiftSection>
  );
}
