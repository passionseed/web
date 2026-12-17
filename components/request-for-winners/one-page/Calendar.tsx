import { formatThaiDate } from "@/lib/content/shift-cohort";

import { RFW } from "../facts";
import { buildCalendar, monthRange, sessionCount, type CalendarDay } from "../journey";

import { COPY } from "./copy";
import styles from "./page.module.css";

const WEEKDAYS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
const KIND: Record<CalendarDay["kind"], string> = {
  session: styles.daySession,
  demo: styles.dayDemo,
  break: styles.dayBreak,
  off: styles.dayOff,
};

/** Every day from the first session to Demo Day, drawn from facts.ts. */
export function Calendar() {
  const weeks = buildCalendar();
  if (!weeks) return null;
  const sessions = sessionCount(weeks);
  return (
    <section className={`${styles.section} ${styles.split}`} data-rfw-section="calendar">
      <div>
        <h2 className={styles.h2}>{COPY.calendar}</h2>
        <p className={styles.body}>
          {sessions} ครั้ง {RFW.scheduleTh} {RFW.formatTh}
        </p>
        <ul className={styles.legend}>
          <li>
            <i className={styles.daySession} aria-hidden="true" /> เจอกันออนไลน์{RFW.sessionTime && ` ${RFW.sessionTime} น.`}
          </li>
          <li>
            <i className={styles.dayBreak} aria-hidden="true" /> {RFW.breakLabelTh}
          </li>
          {RFW.demoDayOn && (
            <li>
              <i className={styles.dayDemo} aria-hidden="true" /> Demo Day {formatThaiDate(RFW.demoDayOn)}
            </li>
          )}
        </ul>
      </div>
      <div className={styles.calendar} role="img" aria-label={`ปฏิทิน ${sessions} ครั้ง และ Demo Day`}>
        <p>{monthRange(weeks)}</p>
        <div className={styles.week}>
          {WEEKDAYS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week.days[0].iso} className={styles.week}>
            {week.days.map((d) => (
              <span key={d.iso} className={KIND[d.kind]}>
                {d.day}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
