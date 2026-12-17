import { formatThaiDate } from "@/lib/content/shift-cohort";

import { RFW } from "../facts";
import { buildCalendar } from "../journey";

import styles from "./page.module.css";

/**
 * The first screen's drawing: every session is one step up, then the exam pause, then Demo Day.
 * The steps come from the same calendar as the dates further down, so they can't disagree.
 */
export function SessionSteps() {
  const weeks = buildCalendar();
  if (!weeks || !RFW.startsOn || !RFW.demoDayOn) return null;
  const sessions = weeks.flatMap((w) => w.days.filter((d) => d.kind === "session"));
  const label = `เจอกัน ${sessions.length} ครั้ง เริ่ม ${formatThaiDate(RFW.startsOn)} ${
    RFW.breakLabelTh
  } แล้วจบด้วย Demo Day ${formatThaiDate(RFW.demoDayOn)}`;
  return (
    <div className={styles.steps} role="img" aria-label={label}>
      {sessions.map((day, i) => (
        <div key={day.iso} className={styles.step} style={{ height: `${20 + (i * 56) / sessions.length}%` }}>
          {i === 0 && (
            <span className={styles.stepStart}>
              เจอกัน {sessions.length} ครั้ง
              <br />
              เริ่ม {formatThaiDate(day.iso, false)}
            </span>
          )}
          {(i === 0 || i === sessions.length - 1) && i + 1}
        </div>
      ))}
      {RFW.breakFrom && (
        <div className={styles.stepBreak}>
          หยุด
          <br />
          สอบ
        </div>
      )}
      <div className={styles.stepDemo}>
        <strong>Demo Day</strong>
        {formatThaiDate(RFW.demoDayOn, false)}
      </div>
    </div>
  );
}
