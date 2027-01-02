import { NO_DAY } from "@/lib/content/shift-high/voyage";
import { beforeClass, dayName, weekFrom } from "@/lib/shift-high/voyage";

import v from "./voyage.module.css";

type Props = {
  now: string;
  /** Undefined: not answered. Null: no day agreed yet. */
  chosen: string | null | undefined;
  /** Who the team goes to, as the start of a sentence. */
  who: string;
  onPick: (day: string | null) => void;
};

/** The next seven days in one row, class nights marked. The choice is said back as a sentence. DRAFT */
export function WeekStrip({ now, chosen, who, onPick }: Props) {
  return (
    <>
      <div className={v.week} role="group" aria-label="7 วันจากวันนี้">
        {weekFrom(now).map(({ day, today, class: night, off }) => {
          const [name, date] = dayName(day).split(" ");
          return (
            <button key={day} type="button" aria-pressed={chosen === day} aria-label={[today && "วันนี้", dayName(day), night && "มีคลาส 19:00", off && "พัก"].filter(Boolean).join(" ")} disabled={off} onClick={() => onPick(day)}>
              <small>{today ? "วันนี้" : name}</small>
              <b>{date}</b>
              {night && <i />}
            </button>
          );
        })}
      </div>
      <p className={v.legend}>
        <i aria-hidden="true" />
        คืนที่มีคลาส 19:00
      </p>
      <p className={v.said} role="status">
        {chosen && `${who} ${dayName(chosen)} ${beforeClass(chosen, now)}`}
        {chosen === null && `${who} ${NO_DAY} ใส่วันทีหลังได้`}
      </p>
      {chosen !== null && (
        <button type="button" className={v.unset} onClick={() => onPick(null)}>
          {NO_DAY}
        </button>
      )}
    </>
  );
}
