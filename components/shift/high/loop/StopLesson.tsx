"use client";

import Link from "next/link";
import { useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { BLOCKS } from "@/lib/content/shift-high/blocks";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { STOPS } from "@/lib/content/shift-high/stops";
import { stopCoachPrompt } from "@/lib/shift-high/stopCoach";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";

/** One stop for a team: what passes, one lesson, one activity, the frame for the board, and ถาม AI. */
export function StopLesson({ n }: { n: number }) {
  const { mine: team } = useLoop();
  const stop = STOPS[n - 1];
  const { lesson, activity, frame } = STOP_GUIDES[n];
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <p className={s.soft}>{`สถานี ${n} จาก ${STOPS.length}`}</p>
      <h1 className={m.title}>{stop.question}</h1>
      <section className={s.step}>
        <h2>ผ่านสถานีนี้เมื่อ</h2>
        <ul className={s.list}>
          {stop.checks.map((check) => (
            <li key={check}>{check}</li>
          ))}
        </ul>
        {stop.honest && <p>{stop.honest}</p>}
      </section>
      <section className={s.step}>
        <h2>{`ทำด้วยกัน ${activity.minutes} นาที`}</h2>
        <p className={s.strong}>{activity.title}</p>
        <ol className={s.list}>
          {activity.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {stop.care && (
          <>
            <p className={s.strong}>ดูแลคนที่เราไปหา</p>
            <ul className={s.list}>
              {stop.care.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </>
        )}
      </section>
      <Ground n={n} />
      <section className={s.step}>
        <h2>บทเรียนสั้น</h2>
        {lesson ? (
          <>
            <p>{lesson.why}</p>
            <Link className={s.link} href={`/hackathon/island/learn/${lesson.id}`} target="_blank">
              {lesson.label}
            </Link>
          </>
        ) : (
          <p>สถานีนี้ยังไม่มีบทเรียน ใช้กิจกรรมด้านบนได้เลย</p>
        )}
      </section>
      <section className={s.step}>
        <h2>{`กรอบบนบอร์ด: ${frame.name}`}</h2>
        <div className={s.frame}>
          {frame.slots.map((cells, i) => (
            <div key={stop.checks[i]}>
              <p>{stop.checks[i]}</p>
              {cells.map((cell) => (
                <span key={cell}>{cell}</span>
              ))}
            </div>
          ))}
        </div>
      </section>
      <Coach text={stopCoachPrompt(n, team.goal)} />
    </div>
  );
}

/** The blocks this stop builds: how to tell one is weak, and one small test. Stop 7 adds none. DRAFT. */
function Ground({ n }: { n: number }) {
  const blocks = BLOCKS.filter((block) => block.stop === n);
  if (blocks.length === 0) return null;
  return (
    <section className={s.step}>
      <h2>เช็กว่าฐานแน่นไหม</h2>
      {blocks.map((block) => (
        <div key={block.id} className={s.check}>
          <h3>{block.name}</h3>
          <dl>
            <div>
              <dt>ยังไม่แน่นถ้า</dt>
              <dd>{block.weak}</dd>
            </div>
            <div>
              <dt>ลองทำสัปดาห์นี้</dt>
              <dd>{block.test}</dd>
            </div>
          </dl>
        </div>
      ))}
    </section>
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
    <details className={s.more}>
      <summary>ถาม AI เรื่องสถานีนี้</summary>
      <p className={s.soft}>AI จะสอนและถามกลับ ไม่ทำงานแทนทีม อ่านให้ครบก่อนส่ง</p>
      <textarea readOnly rows={8} value={text} aria-label="ข้อความที่จะส่งให้ AI" onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className={s.quiet} onClick={() => void copy()}>
        {copied ? "คัดลอกแล้ว" : "คัดลอก"}
      </button>
    </details>
  );
}
