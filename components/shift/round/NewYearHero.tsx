import type { CSSProperties, ReactNode } from "react";

import { latinDateRange } from "@/components/shift/poster/pixel/halloween/halloweenKit";
import { cohortDayCount, formatThaiDate, pairPriceBaht, priceLabel, signupDateLabel, type ShiftCohort } from "@/lib/content/shift-cohort";
import { staticFile } from "@/lib/media/static-file";

import styles from "./newYear.module.css";

/** Goes on SiteChrome for a round whose poster is the New Year night. */
export const newYearLook = styles.look;

const ART = {
  "--ny-city-phone": `url(${staticFile("/shift/new-year/city-phone.png")})`,
  "--ny-city-wide": `url(${staticFile("/shift/new-year/city-wide.png")})`,
  "--ny-rail": `url(${staticFile("/shift/new-year/rail.png")})`,
} as CSSProperties;

/** The poster as a first screen: its headline on the night sky, the checklist, the student on the balcony. */
export function NewYearHero({ cohort, before }: {
  cohort: ShiftCohort;
  /** Said before the round's name in the heading, e.g. "สมัคร". */
  before?: string;
}) {
  return (
    <div className={styles.hero} style={ART}>
      <div className={styles.city} aria-hidden="true" />
      {/* eslint-disable @next/next/no-img-element -- under 400 bytes of pixel art each, must not be resampled */}
      <img className={styles.student} src={staticFile("/shift/new-year/student.png")} width={36} height={73} alt="" />
      <img className={styles.pot} src={staticFile("/shift/new-year/pot.png")} width={14} height={19} alt="" />
      {/* eslint-enable @next/next/no-img-element */}
      <div className={styles.rail} aria-hidden="true" />
      <div className={styles.words}>
        <h1>
          <span className={styles.top}>
            {before && <span className="sr-only">{before} </span>}
            <span className={styles.name}>{cohort.name}</span>
            <span className={styles.dates}>{latinDateRange(cohort.startDate, cohort.endDate)} · ONLINE</span>
          </span>
          <span className={`block ${styles.title}`}>
            <span>ปีใหม่นี้ เลิกแค่คิด</span>
            <span>มาทำให้เสร็จใน {cohortDayCount(cohort)} วัน</span>
          </span>
        </h1>
        <div className={styles.list}>
          <p>ปีนี้ฉันจะ...</p>
          <ul>
            <li><s>ตื่นเช้าทุกวัน</s></li>
            <li><s>เลิกไถมือถือ</s></li>
            <li><s>อ่านหนังสือล่วงหน้า</s></li>
            <li><strong>ทำโปรเจกต์จริง</strong></li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/** The poster's dark band: who it's for, the price, when, the refund and the date to act by. */
export function NewYearFacts({ cohort, open, children }: { cohort: ShiftCohort; open: boolean; children?: ReactNode }) {
  const pair = pairPriceBaht(cohort);
  return (
    <div className={styles.facts}>
      <p className={styles.who}>ม.4–ม.6 · ไม่ต้องมีพื้นฐาน</p>
      <p className={styles.offer}>
        <strong>{priceLabel(cohort)}</strong>
        {pair !== null && (
          <>
            {" "}มากับเพื่อน คนละ <strong>฿{pair.toLocaleString("en-US")}</strong>
          </>
        )}{" "}
        · {cohort.seats} ที่นั่ง
      </p>
      <p>
        {formatThaiDate(cohort.startDate)} ถึง {formatThaiDate(cohort.endDate)} ·{" "}
        <span className={styles.time}>Discord {cohort.sessionTime} น.</span>
      </p>
      <ul className={styles.tags}>
        <li>ทำครบแล้วไม่คุ้ม คืนเงินเต็ม</li>
        {open && <li className={styles.when}>{signupDateLabel(cohort, "ปิดรับสมัคร")}</li>}
      </ul>
      {children}
    </div>
  );
}
