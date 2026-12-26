import {
  CalendarDays,
  Flame,
  Footprints,
  Gift,
  HandCoins,
  HeartPulse,
  Megaphone,
  MessageCircleQuestion,
  QrCode,
  ShieldCheck,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { formatThaiDate } from "@/lib/content/shift-cohort";

import { DeadlineLine } from "../DeadlineLine";
import { cancelledLineTh, RFW, priceLine, startsLineTh } from "../facts";
import { buildCalendar, monthRange, sessionsLineTh, type CalendarDay } from "../journey";
import { APPLY_LABEL } from "../parts";
import { questions } from "../RfwQuestions";

import { COPY } from "./copy";
import { MapEntry } from "./MapEntry";
import { SceneArt } from "./SceneArt";
import { SLOTS } from "./slots";
import styles from "./theme.module.css";
import { WaysIn, WinnersRow } from "./Winners";

const WEEKDAYS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

/** Answered in the price card's free row instead. */
const NOT_HERE = ["who", "elemental"];
/** Also left off /shift-high (2026-12-20): the map block says what a team gets, and Elemental's money is a winners' question. */
const NOT_ON_SHIFT_HIGH = ["get", "money"];

/** A small icon for each question on the live page, by its key. A question without one just shows no icon. */
const QUESTION_ICON: Record<string, LucideIcon> = {
  who: Trophy,
  get: Gift,
  pay: QrCode,
  elemental: Flame,
  parents: ShieldCheck,
  ask: Megaphone,
  money: HandCoins,
};

/** Price, length, place and dates, as a table (from #762). A fact that is still unknown leaves its row out. */
function offerRows(): [string, string][] {
  const rows: [string, string | null | undefined][] = [
    ["เริ่ม", startsLineTh(true)],
    ["ที่ไหน", RFW.formatTh],
    ["Mentor", SLOTS.S5],
    ["Demo Day", RFW.demoDayOn && [formatThaiDate(RFW.demoDayOn), RFW.demoDayTh].filter(Boolean).join(" ")],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

/**
 * What it costs, as two rows in one card (2026-12-20): the paid way (price, dates, mentor, the pay
 * button) and the free way for winners and finalists (WinnersRow, which used to be its own card).
 * On /request-for-winners the free row leads and the paid button goes quiet.
 */
function Offer({ winnersFirst }: { winnersFirst: boolean }) {
  const price = priceLine(RFW.priceBaht);
  const paid = (
    <div className={styles.priceRow}>
      {price && (
        <p className={styles.figure}>
          {price}{" "}
          <span>
            ตลอด {RFW.weeks} สัปดาห์ {RFW.payTh}
          </span>
        </p>
      )}
      <dl className={styles.offer}>
        {offerRows().map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <DeadlineLine className={styles.deadline} />
      <p className={styles.actions} data-way-in="">
        <a href="#pay" data-rfw-cta="offer" className={winnersFirst ? styles.ghostButton : styles.mainButton}>
          {APPLY_LABEL}
          <span aria-hidden="true"> →</span>
        </a>
      </p>
    </div>
  );
  return (
    <section className={`${styles.card} ${styles.offerCard}`} data-rfw-section="offer">
      <h2 className={styles.lead}>
        <span>เอาผลงานไปทำให้</span>
        <span>เป็นธุรกิจจริง</span>
      </h2>
      {winnersFirst ? (
        <>
          <WinnersRow />
          {paid}
        </>
      ) : (
        <>
          {paid}
          <WinnersRow />
        </>
      )}
    </section>
  );
}

/** The first week, in three steps (2026-12-20, it replaces the four methods). Every word is a slot. */
function WeekOne() {
  return (
    <section className={styles.card} data-rfw-section="week1">
      <h2 className={styles.cardTitle}>
        <Footprints aria-hidden="true" />
        {SLOTS.S2_TITLE}
      </h2>
      <ol className={styles.mapSteps}>
        {[SLOTS.S2_1, SLOTS.S2_2, SLOTS.S2_3].map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </section>
  );
}

/**
 * A project that got to real use (facts.ts), under one line on why that is the hard part (a slot).
 * The iceberg, the six needs and the comparison table it replaces were cut on 2026-12-20.
 */
function Proof() {
  const ex = RFW.example;
  if (!ex) return null;
  return (
    <section className={styles.card} data-rfw-section="proof">
      <p className={styles.lead}>{SLOTS.AI_LINE}</p>
      <h2 className={`${styles.cardTitle} ${styles.split}`}>
        <HeartPulse aria-hidden="true" />
        <span>ตัวอย่าง project ที่ไปถึงการใช้งานจริง</span>
      </h2>
      <figure className={styles.example}>
        {/* Already sized and compressed: next/image adds nothing here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ex.image} alt={`หน้าจอของ ${ex.name} ${ex.whatTh}`} width={910} height={550} loading="lazy" decoding="async" />
        <figcaption>
          <strong>{ex.name}</strong>
          {ex.whatTh}
        </figcaption>
      </figure>
      <p className={styles.exampleFact}>
        <span className={styles.statBig}>{ex.weeks} สัปดาห์</span>
        ร่วมมือและนำไปทดสอบกับ {ex.partner} {ex.partnerTh} ภายในเวลา {ex.weeks} สัปดาห์
      </p>
    </section>
  );
}

const KIND: Record<CalendarDay["kind"], string> = {
  session: styles.daySession,
  demo: styles.dayDemo,
  break: styles.dayBreak,
  off: styles.dayOff,
};

/** A start day gets a ring. */
function dayClass(d: CalendarDay): string {
  return d.isStart ? `${KIND[d.kind]} ${styles.dayStart}` : KIND[d.kind];
}

/** Every day from the first session to Demo Day, drawn from facts.ts, the legend first (from #762). */
function Calendar() {
  const weeks = buildCalendar();
  if (!weeks) return null;
  const sessions = sessionsLineTh(weeks);
  return (
    <section className={styles.card} data-rfw-section="calendar">
      <h2 className={styles.cardTitle}>
        <CalendarDays aria-hidden="true" />
        เจอกันวันไหน
      </h2>
      <p className={styles.body}>
        {sessions} {RFW.scheduleTh} {RFW.formatTh} {cancelledLineTh()}
      </p>
      <ul className={styles.legend}>
        <li>
          <i className={styles.daySession} aria-hidden="true" /> เจอกันออนไลน์{RFW.sessionTime && ` ${RFW.sessionTime} น.`}
        </li>
        {RFW.startsOn && (
          <li>
            <i className={`${styles.daySession} ${styles.dayStart}`} aria-hidden="true" /> วันเริ่ม {startsLineTh()}
          </li>
        )}
        <li>
          <i className={styles.dayBreak} aria-hidden="true" />{" "}
          {[RFW.holidayFrom && RFW.holidayLabelTh, RFW.breakLabelTh].filter(Boolean).join(" และ")}
        </li>
        {RFW.demoDayOn && (
          <li>
            <i className={styles.dayDemo} aria-hidden="true" /> Demo Day {formatThaiDate(RFW.demoDayOn)}
          </li>
        )}
      </ul>
      <div className={styles.calendar} role="img" aria-label={`ปฏิทิน ${sessions} และ Demo Day`}>
        <p>{monthRange(weeks)}</p>
        <div className={styles.week}>
          {WEEKDAYS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week.days[0].iso} className={styles.week}>
            {week.days.map((d) => (
              <span key={d.iso} className={dayClass(d)}>
                {d.day}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className={styles.body}>{SLOTS.S4}</p>
    </section>
  );
}

/**
 * Everything under the first screen, in seven blocks (2026-12-20, cut from ten): the map and what a
 * team gets, the first week, the days, a project that got to real use, the price (paid and free in
 * one card), then the questions and both ways in again. Every fact comes from ../facts.ts,
 * ../journey.ts and ../RfwQuestions.tsx; every new line is a slot in ./slots.ts. Cards are near-black
 * so they read over the planet and open space alike.
 */
export function ShiftHighDetails({ winnersFirst }: { winnersFirst: boolean }) {
  const hidden = winnersFirst ? NOT_HERE : [...NOT_HERE, ...NOT_ON_SHIFT_HIGH];
  return (
    <div className={styles.details}>
      <MapEntry />
      <WeekOne />
      <Calendar />
      <Proof />
      <Offer winnersFirst={winnersFirst} />

      <section className={styles.card} data-rfw-section="questions">
        <h2 className={styles.cardTitle}>
          <MessageCircleQuestion aria-hidden="true" />
          ถามก่อนสมัคร
        </h2>
        <div className={styles.faq}>
          {questions()
            .filter(({ key }) => !hidden.includes(key))
            .map(({ key, q, a }, i) => {
              const Icon = QUESTION_ICON[key];
              return (
                <details key={key} open={i === 0}>
                  <summary>
                    {Icon && <Icon className={styles.faqIcon} aria-hidden="true" />}
                    <span className={styles.faqQ}>{q}</span>
                    <span className={styles.faqPlus} aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p>{a}</p>
                </details>
              );
            })}
        </div>
        <p className={styles.body}>
          ยังไม่แน่ใจว่าเหมาะไหม?{" "}
          <a href="#talk" data-rfw-cta="questions_talk" className={styles.link}>
            คุยกับทีมก่อน
          </a>
        </p>
      </section>

      <section className={styles.finale} data-rfw-section="final">
        <SceneArt kind="launch" />
        <h2>
          <span>{COPY.tagline}</span>
        </h2>
        <WaysIn at="final" winnersFirst={winnersFirst} />
        <p className={styles.footLinks}>
          <Link href="/request-for-winners/parent" data-rfw-cta="final_parent" className={styles.link}>
            สำหรับผู้ปกครอง
          </Link>
          <a href={RFW.lineUrl} data-rfw-cta="final_line" target="_blank" rel="noopener noreferrer" className={styles.link}>
            LINE @passionseed
          </a>
        </p>
      </section>
    </div>
  );
}
