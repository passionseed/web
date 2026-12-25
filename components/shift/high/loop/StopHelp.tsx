import Link from "next/link";
import { useState } from "react";

import { CANVAS, StopCanvas } from "@/components/shift/high/stops/StopCanvas";
import { BLOCKS } from "@/lib/content/shift-high/blocks";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { stopCoachPrompt } from "@/lib/shift-high/stopCoach";

import s from "./loop.module.css";

/** The stop's optional sheet, as a picture. It is filled in on the board, never here. */
export function HelperSheet({ stop }: { stop: number }) {
  return (
    <svg className={s.sheet} viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`} role="img" aria-label="แผ่นช่วยคิดของสถานีนี้">
      <StopCanvas stop={stop} />
    </svg>
  );
}

/** Everything a team needs only when it is stuck, closed until asked for. DRAFT. */
export function StopHelp({ n, hint, goal }: { n: number; hint: string; goal: string }) {
  return (
    <section className={s.step}>
      <h2>ติดอยู่?</h2>
      <details className={s.fold}>
        <summary>ขอคำใบ้ 1 ข้อ</summary>
        <p>{hint}</p>
      </details>
      <details className={s.fold}>
        <summary>ดูแผ่นช่วยคิด</summary>
        <p className={s.soft}>ไม่ใช้ก็ได้ ถ้าอยากใช้ เอาไปวางบนบอร์ดแล้วเขียนตรงนั้น</p>
        <Link href={LOOP_ROUTES.board(n, true)} className={s.sheetLink}>
          <HelperSheet stop={n} />
          <span>วางบนบอร์ดของทีม</span>
        </Link>
      </details>
      <Guessing n={n} />
      <Coach text={stopCoachPrompt(n, goal)} />
    </section>
  );
}

/** How to tell that the team is still guessing here, and one small test. Stop 7 has none. */
function Guessing({ n }: { n: number }) {
  const blocks = BLOCKS.filter((block) => block.stop === n);
  if (blocks.length === 0) return null;
  return (
    <details className={s.fold}>
      <summary>เช็กว่าเรารู้จริง หรือยังเดาอยู่</summary>
      {blocks.map((block) => (
        <div key={block.id} className={s.check}>
          <h3>{block.name}</h3>
          <dl>
            <div>
              <dt>ยังเดาอยู่ ถ้า</dt>
              <dd>{block.weak}</dd>
            </div>
            <div>
              <dt>ลองทำสัปดาห์นี้</dt>
              <dd>{block.test}</dd>
            </div>
          </dl>
        </div>
      ))}
    </details>
  );
}

function Coach({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the box selects all on focus, so it can still be copied by hand.
    }
  };
  return (
    <details className={s.fold}>
      <summary>ถาม AI เรื่องสถานีนี้</summary>
      <p className={s.soft}>AI จะสอนและถามกลับ ไม่ทำงานแทนทีม อ่านให้ครบก่อนส่ง</p>
      <textarea readOnly rows={8} value={text} aria-label="ข้อความที่จะส่งให้ AI" onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className={s.quiet} onClick={() => void copy()}>
        {copied ? "คัดลอกแล้ว" : "คัดลอก"}
      </button>
    </details>
  );
}
