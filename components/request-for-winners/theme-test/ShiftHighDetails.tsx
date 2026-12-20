import {
  CalendarDays,
  Flame,
  Gift,
  HandCoins,
  HeartHandshake,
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
import { RFW, priceLine, startsLineTh } from "../facts";
import { buildCalendar, monthRange, sessionsLineTh, type CalendarDay } from "../journey";
import { APPLY_LABEL } from "../parts";
import { questions } from "../RfwQuestions";
import { WHAT_YOU_GET } from "../toolkit/content";

import { COPY } from "./copy";
import { MapEntry } from "./MapEntry";
import { Methods } from "./Methods";
import { ShiftHighWhy } from "./ShiftHighWhy";
import styles from "./theme.module.css";
import { SceneArt } from "./SceneArt";
import { Winners, WaysIn } from "./Winners";

const WEEKDAYS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

/** Answered in the winners' section instead. */
const NOT_HERE = ["who", "elemental"];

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
  const mentor = RFW.helpTh?.find((h) => h.key === "tools");
  const rows: [string, string | null | undefined][] = [
    ["เริ่ม", startsLineTh(true)],
    ["ที่ไหน", RFW.formatTh],
    ["Mentor", RFW.mentorPerWeek ? [RFW.mentorName, `สัปดาห์ละ ${RFW.mentorPerWeek} ครั้ง ${mentor?.body ?? ""}`].filter(Boolean).join(" ") : null],
    ["Demo Day", RFW.demoDayOn && [formatThaiDate(RFW.demoDayOn), RFW.demoDayTh].filter(Boolean).join(" ")],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

/**
 * What it is, what it costs and when, in one card: the last stop before the questions, with its own
 * way in. On /request-for-winners the free way leads, so the paid card keeps the quiet link.
 */
function Offer({ winnersFirst }: { winnersFirst: boolean }) {
  const price = priceLine(RFW.priceBaht);
  return (
    <section className={`${styles.card} ${styles.offerCard}`} data-rfw-section="offer">
      <h2 className={styles.lead}>
        <span>เอาผลงานไปทำให้</span>
        <span>เป็นธุรกิจจริง</span>
      </h2>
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
    </section>
  );
}

/** What the team does for a student, then the goal it all works toward. Shown before any date. */
/**
 * What a team gets (Big, 2026-12-18: a toolkit students can see, not just "mentoring"): its own
 * plan, the six kits, mentor time on the filled-in sheet, and proof it keeps. The check and Kit 1
 * are free, so the card links to the check.
 */
function Help() {
  return (
    <section className={styles.card} data-rfw-section="help">
      <h2 className={styles.cardTitle}>
        <HeartHandshake aria-hidden="true" />
        สิ่งที่ทีมคุณได้
      </h2>
      <ul className={styles.helpList}>
        {WHAT_YOU_GET.map((h) => (
          <li key={h.title}>
            <div>
              <h3>{h.title}</h3>
              <p>{h.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className={styles.actions}>
        <Link href="/shift-high/check" data-rfw-cta="help_check" className={styles.ghostButton}>
          ลองเช็ก project 6 ด้าน ฟรี →
        </Link>
      </p>
      {RFW.goalTh && (
        <div className={styles.goal}>
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn once by scripts/shift-high-scene/graphics.mjs */}
          <img className={styles.loopArt} src="/shift-high/scene/orbit.webp" width={640} height={640} alt="" aria-hidden="true" loading="lazy" decoding="async" />
          <p>
            <span>เป้าหมายเดือนแรก</span>
            {RFW.goalTh}
          </p>
        </div>
      )}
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
        {sessions} {RFW.scheduleTh} {RFW.formatTh}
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
    </section>
  );
}

/**
 * Everything under the first screen, as one story (Big, 2026-12-20): what the team gets, how it works
 * (the map, the four methods, the days), why building is only the start and a project that got there
 * (ShiftHighWhy), the winners' way in (first on /request-for-winners), what it costs and when, the
 * questions people ask first, and both ways in again. Every fact comes from ../facts.ts, ../journey.ts
 * and ../RfwQuestions.tsx. Cards are near-black so they read over the planet and open space alike.
 */
export function ShiftHighDetails({ winnersFirst }: { winnersFirst: boolean }) {
  return (
    <div className={styles.details}>
      {/* A winner meets the free way in before any price. */}
      {winnersFirst && <Winners />}
      {/* What you get, how it works (the map, the methods, the days), why it matters and proof, then the price. */}
      <Help />
      <MapEntry />
      <Methods />
      <Calendar />
      <ShiftHighWhy />
      {!winnersFirst && <Winners />}
      <Offer winnersFirst={winnersFirst} />

      <section className={styles.card} data-rfw-section="questions">
        <h2 className={styles.cardTitle}>
          <MessageCircleQuestion aria-hidden="true" />
          ถามก่อนสมัคร
        </h2>
        <div className={styles.faq}>
          {questions()
            .filter(({ key }) => !NOT_HERE.includes(key))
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
