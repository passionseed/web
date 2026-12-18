import {
  CalendarDays,
  Flame,
  Gift,
  HandCoins,
  HeartHandshake,
  Megaphone,
  MessageCircleQuestion,
  QrCode,
  Rocket,
  ShieldCheck,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { formatThaiDate } from "@/lib/content/shift-cohort";

import { DeadlineLine } from "../DeadlineLine";
import { RFW, SOON_TH, priceLine, startsLineTh } from "../facts";
import { buildCalendar, monthRange, sessionsLineTh, type CalendarDay } from "../journey";
import { questions } from "../RfwQuestions";

import { ShiftHighWhy } from "./ShiftHighWhy";
import styles from "./theme.module.css";
import { VARIANTS, type Variant } from "./variants";
import { FinaleArt, FrameworkArt, JourneyArt, LoopArt, MentorArt, PriceArt, StartArt, ToolsArt, WeeksArt, WinnerArt } from "./Vectors";

const WEEKDAYS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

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

type Stat = { art: ReactNode; big: string; label: string; note: string | null };

/**
 * What is true whichever start a student picks: the length, and the price of this page (free for
 * winners, the paid price on Shift[High]). A fact still unknown in facts.ts leaves its tile out.
 */
function stats(variant: Variant): Stat[] {
  const rows: Stat[] = [{ art: <WeeksArt />, big: String(RFW.weeks), label: "สัปดาห์", note: RFW.formatTh }];
  if (variant === "winners") {
    const free = priceLine(RFW.winnersPriceBaht);
    if (free) rows.push({ art: <WinnerArt />, big: free, label: "สำหรับผู้ชนะการแข่งขัน", note: null });
  } else {
    const price = priceLine(RFW.priceBaht);
    if (price) rows.push({ art: <PriceArt />, big: price, label: `ตลอด ${RFW.weeks} สัปดาห์`, note: RFW.payTh });
  }
  return rows;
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

/** The start, or two to choose between. The second hides while its dates are not in facts.ts. */
function Starts() {
  if (!RFW.startsOn) return null;
  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>
        <Rocket aria-hidden="true" />
        {RFW.secondStartsOn ? "เลือกวันเริ่มที่สะดวก" : "เริ่มวันไหน"}
      </h2>
      <div className={styles.starts}>
        <div className={styles.start} style={RFW.secondStartsOn ? undefined : { gridColumn: "1 / -1" }}>
          <StartArt newYear={!RFW.secondStartsOn} />
          <p className={styles.startLabel}>{RFW.secondStartsOn ? "เริ่มก่อนปีใหม่" : "เริ่มพร้อมกันทุกทีม"}</p>
          <p className={styles.statBig}>{formatThaiDate(RFW.startsOn, false)}</p>
          <p className={styles.startLine}>
            เริ่ม {formatThaiDate(RFW.startsOn)}
            {RFW.demoDayOn && <> ถึง Demo Day {formatThaiDate(RFW.demoDayOn)}</>}
          </p>
          <DeadlineLine className={styles.startDeadline} />
        </div>
        {RFW.secondStartsOn && (
          <div className={styles.start}>
            <StartArt newYear />
            <p className={styles.startLabel}>เข้าร่วมหลังปีใหม่</p>
            <p className={styles.statBig}>{formatThaiDate(RFW.secondStartsOn, false)}</p>
            <p className={styles.startLine}>
              เริ่ม {formatThaiDate(RFW.secondStartsOn)}
              {RFW.secondEndsOn ? <> ถึง {formatThaiDate(RFW.secondEndsOn)}</> : RFW.demoDayOn && <> ถึง Demo Day {formatThaiDate(RFW.demoDayOn)}</>}
            </p>
            {!RFW.secondEndsOn && !RFW.demoDayOn && <p className={styles.startSoon}>Demo Day {SOON_TH}</p>}
          </div>
        )}
      </div>
    </section>
  );
}

function Cell({ day }: { day: CalendarDay }) {
  const kind = day.kind === "demo" ? styles.calDemo : day.kind === "session" ? styles.calSession : styles.calOff;
  return (
    <div className={`${styles.calCell} ${kind} ${day.isStart ? styles.calStart : ""}`}>
      <span>{day.day}</span>
      {day.kind === "session" && <i aria-hidden="true" />}
      {day.kind === "demo" && <small>Demo Day</small>}
    </div>
  );
}

function Weekdays() {
  return (
    <div className={styles.calRow}>
      {WEEKDAYS.map((d) => (
        <span key={d} className={styles.calHead}>
          {d}
        </span>
      ))}
    </div>
  );
}

/** Whole weeks, Monday to Sunday, covering `from` to `to`. Days inside the span are lit; the ends are ringed. */
function spanWeeks(from: string, to: string): { iso: string; day: number; inside: boolean; edge: boolean }[][] {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const cursor = new Date(`${from}T00:00:00Z`);
  cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7));
  const weeks: { iso: string; day: number; inside: boolean; edge: boolean }[][] = [];
  while (iso(cursor) <= to) {
    const week = [];
    for (let i = 0; i < 7; i++, cursor.setUTCDate(cursor.getUTCDate() + 1)) {
      const day = iso(cursor);
      week.push({ iso: day, day: cursor.getUTCDate(), inside: day >= from && day <= to, edge: day === from || day === to });
    }
    weeks.push(week);
  }
  return weeks;
}

/**
 * The days, one grid for each start. The first is the live page's own calendar. The second only marks
 * its first and last day, because which days it meets is not set yet.
 */
function Calendar() {
  const weeks = buildCalendar();
  if (!weeks) return null;
  const sessions = sessionsLineTh(weeks);
  const second = RFW.secondStartsOn && RFW.secondEndsOn ? spanWeeks(RFW.secondStartsOn, RFW.secondEndsOn) : null;
  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>
        <CalendarDays aria-hidden="true" />
        เจอกันวันไหน
      </h2>

      {RFW.startsOn && <h3 className={styles.calTitle}>เริ่ม {startsLineTh()}</h3>}
      <p className={styles.body}>
        {sessions} {RFW.scheduleTh}
        {RFW.formatTh ? ` ${RFW.formatTh}` : ""}
      </p>
      <div className={styles.cal} role="img" aria-label={`ปฏิทิน ${sessions} และ Demo Day`}>
        <p className={styles.calMonth}>{monthRange(weeks)}</p>
        <Weekdays />
        {weeks.map((week) => (
          <div key={week.days[0].iso} className={`${styles.calRow} ${week.isBreak ? styles.calBreak : ""}`}>
            {week.days.map((day) => (
              <Cell key={day.iso} day={day} />
            ))}
            {week.isBreak && <span className={styles.calBreakLabel}>{RFW.breakLabelTh}</span>}
            {week.isUnset && <span className={styles.calBreakLabel}>{RFW.unsetLabelTh}</span>}
          </div>
        ))}
      </div>
      <ul className={styles.legend}>
        <li>
          <i className={styles.legendDot} aria-hidden="true" />
          เจอกันออนไลน์{RFW.sessionTime ? ` ${RFW.sessionTime} น.` : ""}
        </li>
        {RFW.startsOn && (
          <li>
            <i className={styles.legendStart} aria-hidden="true" />
            วันเริ่ม {startsLineTh()}
          </li>
        )}
        <li>
          <i className={styles.legendBreak} aria-hidden="true" />
          {RFW.breakLabelTh}
        </li>
        <li>
          <i className={styles.legendDemo} aria-hidden="true" />
          Demo Day
        </li>
      </ul>

      {second && RFW.secondStartsOn && RFW.secondEndsOn && (
        <>
          <h3 className={`${styles.calTitle} ${styles.calTitleNext}`}>เริ่ม {formatThaiDate(RFW.secondStartsOn)}</h3>
          <p className={styles.body}>
            {formatThaiDate(RFW.secondStartsOn)} ถึง {formatThaiDate(RFW.secondEndsOn)}
            {RFW.mentorPerWeek ? ` สัปดาห์ละ ${RFW.mentorPerWeek} ครั้ง` : ""} วันที่เจอกัน {SOON_TH}
          </p>
          <div
            className={styles.cal}
            role="img"
            aria-label={`ปฏิทิน ${formatThaiDate(RFW.secondStartsOn)} ถึง ${formatThaiDate(RFW.secondEndsOn)}`}
          >
            <Weekdays />
            {second.map((week) => (
              <div key={week[0].iso} className={styles.calRow}>
                {week.map((d) => (
                  <div key={d.iso} className={`${styles.calCell} ${d.inside ? styles.calIn : styles.calOff} ${d.edge ? styles.calStart : ""}`}>
                    <span>{d.day}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/**
 * Everything under the first screen, in the new look: what it is, why building is only the start
 * (ShiftHighWhy), what the team helps with, the two
 * starts to choose from, the days, the questions people ask first, and the way in again. Every fact
 * comes from ../facts.ts, ../journey.ts and ../RfwQuestions.tsx. Cards are dark glass so they read
 * over the planet too.
 */
export function ShiftHighDetails({ variant }: { variant: Variant }) {
  const { cta, hideQuestions } = VARIANTS[variant];
  const winners = variant === "winners";
  return (
    <div className={styles.details}>
      <section className={styles.card}>
        <JourneyArt from={winners ? "trophy" : "project"} />
        <h2 className={styles.lead}>
          {winners ? (
            <>
              <span>เคยชนะการแข่งขันมาแล้ว</span> <span>เอาผลงานนั้นไปทำให้</span>
              <span>เป็นธุรกิจจริง</span>
            </>
          ) : (
            <>
              <span>เอาผลงานไปทำให้</span>
              <span>เป็นธุรกิจจริง</span>
            </>
          )}
        </h2>
        <dl className={styles.stats}>
          {stats(variant).map((s) => (
            <div key={s.label}>
              {s.art}
              <dd className={styles.statBig}>{s.big}</dd>
              <dt className={styles.statLabel}>{s.label}</dt>
              {s.note && <dd className={styles.statNote}>{s.note}</dd>}
            </div>
          ))}
        </dl>
      </section>

      <ShiftHighWhy />
      <Help />
      <Starts />
      <Calendar />

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <MessageCircleQuestion aria-hidden="true" />
          ถามก่อนสมัคร
        </h2>
        <div className={styles.faq}>
          {questions()
            .filter(({ key }) => !hideQuestions.includes(key))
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
          {winners ? (
            <a href={RFW.lineUrl} target="_blank" rel="noopener noreferrer" className={styles.link}>
              ทักทีมทาง LINE @passionseed
            </a>
          ) : (
            <a href="#talk" className={styles.link}>
              คุยกับทีมก่อน
            </a>
          )}
        </p>
      </section>

      <section className={styles.finale}>
        <FinaleArt from={winners ? "trophy" : "project"} />
        <h2>
          {winners ? (
            <>
              <span>ชนะมาแล้ว</span>
              <span>อย่าให้ผลงานจบแค่บนเวที</span>
            </>
          ) : (
            <span>ส่งต่อ project สู่การใช้งานจริง</span>
          )}
        </h2>
        <a
          href={cta.href}
          data-rfw-cta={cta.external ? "final_line" : "final"}
          className={styles.mainButton}
          {...(cta.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {cta.label} <span aria-hidden="true">→</span>
        </a>
        <p className={styles.footLinks}>
          {/* The parents' page explains the paid program, so only the paid page links to it. */}
          {!winners && (
            <Link href="/request-for-winners/parent" data-rfw-cta="final_parent" className={styles.link}>
              สำหรับผู้ปกครอง
            </Link>
          )}
          <a href={RFW.lineUrl} target="_blank" rel="noopener noreferrer" className={styles.link}>
            LINE @passionseed
          </a>
        </p>
      </section>
    </div>
  );
}
