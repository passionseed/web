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
import type { ReactNode } from "react";

import { formatThaiDate } from "@/lib/content/shift-cohort";

import { DeadlineLine } from "../DeadlineLine";
import { RFW, priceLine, startsLineTh } from "../facts";
import { buildCalendar, monthRange, sessionsLineTh, type CalendarDay } from "../journey";
import { questions } from "../RfwQuestions";

import { COPY } from "./copy";
import { Methods } from "./Methods";
import { ShiftHighWhy } from "./ShiftHighWhy";
import styles from "./theme.module.css";
import { FinaleArt, FrameworkArt, JourneyArt, LoopArt, MentorArt, ToolsArt } from "./Vectors";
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

/** The drawing for each kind of help in facts.ts, by its key. */
const HELP_ART: Record<string, ReactNode> = {
  mentor: <MentorArt />,
  framework: <FrameworkArt />,
  tools: <ToolsArt />,
};

/** Price, length, place and dates, as a table (from #762). A fact that is still unknown leaves its row out. */
function offerRows(): [string, string][] {
  const mentor = RFW.helpTh?.find((h) => h.key === "tools");
  const rows: [string, string | null | undefined][] = [
    ["เริ่ม", startsLineTh(true)],
    ["ที่ไหน", RFW.formatTh],
    ["Mentor", RFW.mentorPerWeek && [RFW.mentorName, `สัปดาห์ละ ${RFW.mentorPerWeek} ครั้ง ${mentor?.body ?? ""}`].filter(Boolean).join(" ")],
    ["Demo Day", RFW.demoDayOn && [formatThaiDate(RFW.demoDayOn), RFW.demoDayTh].filter(Boolean).join(" ")],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

/** What it is, what it costs and when, in one card. */
function Offer() {
  const price = priceLine(RFW.priceBaht);
  return (
    <section className={styles.card} data-rfw-section="offer">
      <JourneyArt from="project" />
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
    </section>
  );
}

/** What the team does for a student, then the goal it all works toward. Shown before any date. */
function Help() {
  if (!RFW.helpTh) return null;
  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>
        <HeartHandshake aria-hidden="true" />
        เราช่วยอะไรบ้าง
      </h2>
      <ul className={styles.helpList}>
        {RFW.helpTh.map((h) => (
          <li key={h.key}>
            {HELP_ART[h.key]}
            <div>
              <h3>{h.title}</h3>
              <p>{h.body}</p>
            </div>
          </li>
        ))}
      </ul>
      {RFW.goalTh && (
        <div className={styles.goal}>
          <LoopArt />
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

/** A start day gets a ring; a day in the New Year week, not set yet, gets a dashed box. */
function dayClass(d: CalendarDay, unsetWeek: boolean): string {
  if (unsetWeek && d.kind === "off") return styles.dayUnset;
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
          <i className={styles.dayBreak} aria-hidden="true" /> {RFW.breakLabelTh}
        </li>
        {RFW.unsetFrom && (
          <li>
            <i className={styles.dayUnset} aria-hidden="true" /> {RFW.unsetLabelTh}
          </li>
        )}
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
              <span key={d.iso} className={dayClass(d, week.isUnset)}>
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
 * Everything under the first screen: what it costs and when, the winners' way in (first on
 * /request-for-winners), why building is only the start (ShiftHighWhy), what the team helps with, the
 * four methods, the days, the questions people ask first, and both ways in again. Every fact comes from
 * ../facts.ts, ../journey.ts and ../RfwQuestions.tsx. Cards are dark tint so they read over the planet.
 */
export function ShiftHighDetails({ winnersFirst }: { winnersFirst: boolean }) {
  return (
    <div className={styles.details}>
      {/* A winner meets the free way in before any price. */}
      {winnersFirst && <Winners />}
      <Offer />
      <ShiftHighWhy />
      <Help />
      <Methods />
      <Calendar />
      {!winnersFirst && <Winners />}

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
        <FinaleArt from={winnersFirst ? "trophy" : "project"} />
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
