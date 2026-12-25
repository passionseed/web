import { cn } from "@/lib/utils";
import type { Day, Problem } from "@/lib/next/types";
import { DAY_LETTERS, daysOfMonth } from "@/lib/next/problems/count";
import { weekdayOf } from "@/lib/next/world/dates";
import { ringPath } from "./ring";
import styles from "./calendar.module.css";

const MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1] ?? "";

interface CalendarPageProps {
  /** "2027-01" */
  month: string;
  /** Days somebody counted. A pen ring for each time it happened. */
  marks: Problem["marks"];
  /** Weekdays the owner guesses it happens, and how often: a pencil ring, from `today` on. */
  guessDays?: number[];
  guessTimes?: number;
  /** Days the team's thing was really used. */
  used?: Day[];
  today?: Day;
  /** Rings draw themselves one after another. */
  draw?: boolean;
  /** For the market: the rings and nothing else. */
  small?: boolean;
  /** What the picture says, for someone who can't see it. */
  label: string;
}

/**
 * One month on a paper wall calendar: how often a problem really happens, seen
 * before anyone reads a word. A blue pen ring was counted by the owner; a pencil ring is a guess. The record uses the same two.
 */
export function CalendarPage({ month, marks, guessDays = [], guessTimes = 1, used = [], today, draw, small, label }: CalendarPageProps) {
  const days = daysOfMonth(month);
  const counted = new Map(marks.map((mark) => [mark.date, mark.times]));
  let order = 0;
  return (
    <figure className={cn(styles.page, small && styles.small)} role="img" aria-label={label}>
      <div className={styles.head} aria-hidden="true">
        <b>{monthName(month)}</b>
        <span>{Number(month.slice(0, 4)) + 543}</span>
      </div>
      <div className={styles.grid} aria-hidden="true">
        {!small && DAY_LETTERS.map((letter) => <span key={letter} className={styles.weekday}>{letter}</span>)}
        {days.map((day, index) => {
          const times = counted.get(day);
          const isGuess = times === undefined && guessDays.includes(weekdayOf(day)) && (!today || day >= today);
          const loops = isGuess ? guessTimes : times;
          if (loops) order += 1;
          return (
            <span
              key={day}
              className={cn(styles.day, day === today && styles.today, weekdayOf(day) === 0 && styles.sunday)}
              style={index === 0 ? { gridColumnStart: weekdayOf(day) + 1 } : undefined}
            >
              {Boolean(loops) && (
                <svg viewBox="0 0 40 40" className={cn(styles.ring, isGuess && styles.guess, draw && styles.draw)}>
                  <path d={ringPath(day, loops!)} pathLength={1} style={{ animationDelay: `${order * 55}ms` }} />
                </svg>
              )}
              <i>{Number(day.slice(8))}</i>
              {times === 0 && <em className={styles.zero} />}
              {used.includes(day) && <em className={styles.used} />}
            </span>
          );
        })}
      </div>
    </figure>
  );
}
