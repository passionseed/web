"use client";

import Link from "next/link";
import { useState } from "react";

import { CHECK, weakest, type Score } from "./content";
import styles from "./toolkit.module.css";

/**
 * The free 6-point check (Big, 2026-12-18): one question per need, three answers each, and the need
 * to start with. Nothing is sent or saved: the answers stay on this screen.
 */
export function CheckForm() {
  const [scores, setScores] = useState<(Score | null)[]>(() => CHECK.map(() => null));
  const answered = scores.every((s): s is Score => s !== null);

  return (
    <>
      {CHECK.map((area, i) => (
        <fieldset key={area.key} className={`${styles.card} ${styles.area}`}>
          <legend>
            {i + 1}. {area.title}
            <span>{area.question}</span>
          </legend>
          <div className={styles.answers}>
            {area.answers.map((answer, score) => (
              <label key={answer}>
                <input
                  type="radio"
                  name={area.key}
                  checked={scores[i] === score}
                  onChange={() => setScores((all) => all.map((s, j) => (j === i ? (score as Score) : s)))}
                />
                {answer}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {answered ? <Result scores={scores as Score[]} /> : <p className={styles.body}>ตอบครบ 6 ข้อ แล้วผลจะขึ้นตรงนี้</p>}
    </>
  );
}

function Result({ scores }: { scores: Score[] }) {
  const all = scores.every((s) => s === 2);
  const at = weakest(scores);
  const start = CHECK[at];
  return (
    <section className={`${styles.card} ${styles.done}`} aria-live="polite">
      <h2 className={styles.cardTitle}>{all ? "ทีมให้คะแนนตัวเองเต็มทั้ง 6 ด้าน" : `เริ่มที่: ${start.title}`}</h2>
      <div className={styles.bars}>
        {CHECK.map((area, i) => (
          <div key={area.key} className={`${styles.bar} ${!all && i === at ? styles.start : ""}`}>
            <span>{area.title}</span>
            <span className={styles.meter} aria-label={`${scores[i]} จาก 2`}>
              <i className={scores[i] >= 1 ? styles.on : undefined} />
              <i className={scores[i] >= 2 ? styles.on : undefined} />
            </span>
          </div>
        ))}
      </div>
      {all ? (
        <p className={styles.body}>ลองเช็กว่าทุกด้านมีหลักฐานจริง เช่น บันทึกการคุย ผลทดสอบ หรือลิงก์ผลงาน</p>
      ) : (
        <p className={styles.body}>
          เครื่องมือที่ใช้: <strong>{start.kit}</strong>
          {!start.href && " สำหรับทีมใน Shift[High]"}
        </p>
      )}
      <div className={styles.actions}>
        {!all && start.href ? (
          <Link href={start.href} className={styles.mainButton} data-rfw-cta="check_kit">
            เปิด{start.kit} ฟรี →
          </Link>
        ) : (
          <>
            <Link href="/shift-high#pay" className={styles.mainButton} data-rfw-cta="check_apply">
              สมัคร Shift[High] →
            </Link>
            <Link href="/shift-high/kit/find-users" className={styles.link} data-rfw-cta="check_kit1">
              หรือเริ่มจากชุดที่ 1 ฟรี
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
