"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { type Done, LINE_MAX, nextStep, sendWork, workStop } from "@/lib/shift-high/loop";
import { SAMPLE_BOARD } from "@/lib/shift-high/loopSample";
import { cleanLine } from "@/lib/shift-high/teams";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import { LassoBoard } from "./LassoBoard";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";

const DONE: { value: Done; label: string }[] = [
  { value: "yes", label: "ทำแล้ว" },
  { value: "partly", label: "ทำได้บางส่วน" },
  { value: "no", label: "ยังไม่ได้ทำ" },
];

/** Starters for the help line. The team can change the words. DRAFT. */
const HELP = ["ช่วยดูว่าเราคิดข้ามอะไรไปไหม", "เลือกไม่ได้ว่าจะทำอะไรก่อน", "หาคนมาลองไม่ได้", "ติดเรื่องเครื่องมือ"];

/** Send work: was the last thing done, circle the work, what changed your mind, what help you want. */
export function SendWork() {
  const { mine: team, update } = useLoop();
  const router = useRouter();
  const [done, setDone] = useState<Done | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [changed, setChanged] = useState("");
  const [help, setHelp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const stop = STOPS[workStop(team) - 1];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const mind = cleanLine(changed, LINE_MAX);
    if (team.focus && !done) return setError("บอกก่อนว่าสิ่งที่ตกลงไว้ทำแล้วหรือยัง ยังไม่ได้ทำก็ส่งได้");
    if (picked.size === 0) return setError("วงงานบนบอร์ดก่อนส่ง");
    if (!mind) return setError("เขียนโน้ตว่าอะไรทำให้เปลี่ยนใจ ถ้าไม่เปลี่ยน บอกว่าอะไรยืนยันความคิดเดิม");
    const work = SAMPLE_BOARD.filter((item) => picked.has(item.id)).map((item) => item.text);
    update(team.id, (old, at) => sendWork(old, { work, changed: mind, help: cleanLine(help, LINE_MAX), reaction: "none", done: done ?? "yes" }, at));
    router.push(LOOP_ROUTES.book);
  };

  // One piece of work waits for a mentor at a time, so nothing a team sends goes unread.
  if (nextStep(team) !== "send") {
    return (
      <div className={s.form}>
        <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
        <h1 className={m.title}>ส่งงานแล้ว</h1>
        <p className={s.goal}>พี่ยังไม่ได้ตอบงานล่าสุด คุยกันก่อน แล้วค่อยส่งรอบต่อไป</p>
        <Link className={s.main} href={LOOP_ROUTES.book}>
          เวลาคุยกับพี่
        </Link>
      </div>
    );
  }

  return (
    <form className={s.form} onSubmit={submit} onChange={() => setError(null)}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <h1 className={m.title}>ส่งงานสถานี {stop.n}</h1>
      <p className={s.goal}>{stop.question}</p>

      {team.focus && (
        <fieldset className={s.step}>
          <legend>สิ่งที่ตกลงกันไว้ ทำแล้วหรือยัง</legend>
          <p>{team.focus.text}</p>
          <div className={s.choices}>
            {DONE.map((item) => (
              <label key={item.value}>
                <input type="radio" name="done" checked={done === item.value} onChange={() => setDone(item.value)} />
                {item.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <section className={s.step}>
        <h2>วงงานที่อยากให้พี่ดู</h2>
        <p>ลากนิ้ววงรอบชิ้นงาน หรือแตะทีละชิ้น</p>
        <LassoBoard items={SAMPLE_BOARD} picked={picked} onPick={setPicked} />
        <details className={s.more}>
          <summary>สถานีนี้พี่จะดูอะไร</summary>
          <ul className={s.list}>
            {stop.checks.map((check) => (
              <li key={check}>{check}</li>
            ))}
          </ul>
        </details>
      </section>

      <label className={s.step}>
        <span className={s.stepTitle}>{STOPS_COPY.note.ask}</span>
        <textarea value={changed} rows={3} maxLength={LINE_MAX} onChange={(e) => setChanged(e.target.value)} />
      </label>

      <div className={s.step}>
        <label>
          <span className={s.stepTitle}>อยากให้พี่ช่วยเรื่องอะไร</span>
          <textarea value={help} rows={2} maxLength={LINE_MAX} placeholder="ไม่มีก็เว้นไว้ได้" onChange={(e) => setHelp(e.target.value)} />
        </label>
        <div className={s.chips}>
          {HELP.map((text) => (
            <button key={text} type="button" onClick={() => setHelp(text)}>
              {text}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className={m.error} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={s.main}>
        ส่งให้พี่ดู
      </button>
      <p className={s.soft}>ทั้งทีมเห็นสิ่งที่ส่ง ไม่ใส่ชื่อจริงหรือช่องทางติดต่อของใคร</p>
    </form>
  );
}
