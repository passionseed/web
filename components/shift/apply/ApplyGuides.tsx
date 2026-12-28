import type { ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";

import { ShiftAttributedLink } from "@/components/shift/ShiftAttributedLink";
import { T, tint } from "@/components/shift/theme/tokens";
import styles from "@/components/shift/shiftSub.module.css";
import { REFUND_HOW, refundSteps } from "@/lib/content/shift-refund";
import {
  cohortDayCount,
  cohortPath,
  formatThaiDate,
  formatThaiDateRange,
  pairPriceBaht,
  pairTotalDiscountBaht,
  priceLabel,
  teamSizeLabel,
  type ShiftCohort,
} from "@/lib/content/shift-cohort";

/**
 * Wayfinding around the apply form. Most applicants land here straight from
 * an Instagram ad on a phone, without ever seeing the round page, so the
 * form says plainly where the details live and which weeks are still open.
 */

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-3">
      <dt className="w-20 shrink-0 pt-0.5 text-sm" style={{ color: tint("99") }}>
        {label}
      </dt>
      <dd className="min-w-0 flex-1 font-semibold leading-relaxed">{children}</dd>
    </div>
  );
}

/**
 * The round in 30 seconds, right above the form. Most applicants arrive from
 * an Instagram ad and never saw the round page, and the back pill is too
 * small to notice, so the facts that decide "should I apply" live here, with
 * one big button to the full page.
 */
export function CohortQuickFacts({ cohort }: { cohort: ShiftCohort }) {
  const pair = pairPriceBaht(cohort);
  return (
    <section
      aria-labelledby="quick-facts"
    >
      <h2 id="quick-facts" className="text-xl font-semibold leading-relaxed">
        {cohort.name} ใน 30 วินาที
      </h2>

      <dl className="mt-4 divide-y divide-white/10">
        <Fact label="ทำอะไร">
          สร้างของจริง 1 ชิ้นจากปัญหาที่เราเลือกเอง ให้คนนอกใช้จริง แล้วสรุปเป็นพอร์ต 1 หน้า
        </Fact>
        <Fact label="เมื่อไหร่">
          {formatThaiDateRange(cohort.startDate, cohort.endDate)}
          <br />
          ทุกคืน {cohort.sessionTime} น. ออนไลน์บน Discord
        </Fact>
        <Fact label="ทีม">ทำคนเดียวหรือกับเพื่อน {teamSizeLabel(cohort)}</Fact>
        <Fact label="ราคา">
          {priceLabel(cohort)} ต่อคน
          {pair !== null && (
            <span className="block font-normal" style={{ color: tint("cc") }}>
              {`มากับเพื่อนเป็นคู่ ลดรวม ฿${pairTotalDiscountBaht(cohort).toLocaleString("en-US")} เหลือคนละ ฿${pair.toLocaleString("en-US")}`}
            </span>
          )}
        </Fact>
        {cohort.priceBaht > 0 && (
          <Fact label="คืนเงิน">
            ถ้าทำครบทุกขั้นตอนทั้ง {cohortDayCount(cohort)} วันแล้วยังรู้สึกว่าไม่คุ้ม คืนเต็มจำนวน
            <ol className="mt-1 list-decimal space-y-0.5 pl-5 font-normal" style={{ color: tint("cc") }}>
              {refundSteps(cohortDayCount(cohort)).map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <span className="mt-1 block font-normal" style={{ color: tint("cc") }}>
              {REFUND_HOW}
            </span>
          </Fact>
        )}
      </dl>

      <details className="group mt-2 border-t pt-3" style={{ borderColor: tint("1a") }}>
        <summary
          className="flex cursor-pointer list-none items-center justify-between min-h-11 font-semibold [&::-webkit-details-marker]:hidden"
          style={{ color: T.accent3 }}
        >
          ดู {cohortDayCount(cohort)} วันทีละวัน
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
        </summary>
        <ol className="mt-3 space-y-2.5">
          {cohort.schedule.map((day) => (
            <li key={day.day} className="flex gap-3 leading-relaxed">
              <span
                className="w-12 shrink-0 font-semibold"
                style={{ color: T.accent1 }}
              >
                Day {day.day}
              </span>
              <span>
                <span className="font-semibold">{day.title}</span>
                <span className="block text-xs" style={{ color: tint("80") }}>
                  {formatThaiDate(day.date)} · {day.label}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </details>

      <ShiftAttributedLink
        href={cohortPath(cohort)}
        className="site-link mt-3"
      >
        อ่านรายละเอียดเต็มและ FAQ
        <ArrowRight className="h-4 w-4 shrink-0" />
      </ShiftAttributedLink>
      <p className="text-sm" style={{ color: tint("99") }}>
        กลับมากรอกต่อได้ ที่พิมพ์ไว้ไม่หาย
      </p>
    </section>
  );
}

function roundLabel(cohort: ShiftCohort) {
  return `${cohort.name} · ${formatThaiDateRange(cohort.startDate, cohort.endDate)}`;
}

/**
 * Pick another week when this one clashes with exams. Only renders when more
 * than one round is open; a single option is not a choice.
 */
export function RoundSwitcher({
  current,
  open,
}: {
  current: ShiftCohort;
  open: ShiftCohort[];
}) {
  if (open.length < 2) return null;
  return (
    <nav aria-label="เลือกรอบ" className="mt-8">
      <p style={{ color: tint("cc") }}>
        ไม่ว่างสัปดาห์นี้? เลือกรอบอื่นได้ คำตอบที่กรอกไว้ตามไปด้วย
      </p>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {open.map((cohort) => {
          const selected = cohort.round === current.round;
          return (
            <ShiftAttributedLink
              key={cohort.round}
              href={cohort.applyUrl}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold transition-transform active:scale-95 ${
                selected
                  ? "bg-white text-[#10111a]"
                  : "bg-[#14141c] text-[#c8c9d2]"
              }`}
            >
              {roundLabel(cohort)}
            </ShiftAttributedLink>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Shown instead of the form when an old link points at a round that has
 * closed, so a late applicant is sent to the next open week rather than
 * filling a form for a sprint that already started.
 */
export function ClosedRoundNotice({
  requested,
  open,
}: {
  requested: ShiftCohort;
  open: ShiftCohort[];
}) {
  return (
    <div>
      <h1 className={`site-first-title ${styles.long}`}>
        {requested.name}
        <br />
        ปิดรับสมัครแล้ว
      </h1>
      {open.length > 0 ? (
        <>
          <p className="site-first-line">รอบถัดไปยังเปิดอยู่ สมัครได้เลย</p>
          <div className="mt-6 flex flex-col items-start gap-3">
            {open.map((cohort) => (
              <ShiftAttributedLink key={cohort.round} href={cohort.applyUrl} className="site-button w-full sm:w-auto">
                <span>
                  สมัคร {cohort.name} · ปิดรับ {formatThaiDate(cohort.applyDeadline)}
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </ShiftAttributedLink>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="site-first-line">ยังไม่เปิดรอบใหม่ ดูรุ่นที่ผ่านมาและติดตามรอบถัดไปได้ที่หน้า SHIFT</p>
          <ShiftAttributedLink href="/shift" className="site-button mt-6 w-full sm:w-auto">
            <span>ดูทุกรุ่น</span>
            <ArrowRight size={18} aria-hidden="true" />
          </ShiftAttributedLink>
        </>
      )}
    </div>
  );
}
