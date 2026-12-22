"use client";

import { type FormEvent, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { NOTE_LINES, TALK_GUIDE } from "@/lib/content/shift-high/stop-guide";
import { GREEN_STOP, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { lastSend, LINE_MAX, type LoopTeam, writeNote } from "@/lib/shift-high/loop";
import { SAMPLE_MENTOR } from "@/lib/shift-high/loopSample";
import { cleanLine } from "@/lib/shift-high/teams";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";

type Line = keyof typeof NOTE_LINES;
const LINES = Object.keys(NOTE_LINES) as Line[];
const EMPTY: Record<Line, string> = { saw: "", better: "", question: "", oneThing: "" };

/** After the talk: the two checks, then four lines the whole team reads. */
export function NoteForm({ team, stop, onSaved }: { team: LoopTeam; stop: number; onSaved: () => void }) {
  const { update } = useLoop();
  const [lines, setLines] = useState(EMPTY);
  const [seen, setSeen] = useState<[boolean, boolean]>([false, false]);
  const [green, setGreen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const waiting = lastSend(team)?.status === "waiting";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = { saw: "", better: "", question: "", oneThing: "" };
    for (const key of LINES) {
      const line = cleanLine(lines[key], LINE_MAX);
      if (!line) return setError(`ยังขาดบรรทัด "${NOTE_LINES[key].label}"`);
      clean[key] = line;
    }
    update(team.id, (old, at) => writeNote(old, { ...clean, mentor: SAMPLE_MENTOR, block: null, seen: waiting ? seen : null, green, verdicts: {} }, at));
    onSaved();
    window.scrollTo({ top: 0 });
  };
  const check = (i: 0 | 1) => setSeen(i === 0 ? [!seen[0], seen[1]] : [seen[0], !seen[1]]);

  return (
    <form className={s.step} onSubmit={submit}>
      <h2>คุยแล้ว เขียนโน้ต 4 บรรทัด</h2>
      <p>ทั้งทีมอ่านได้ทุกบรรทัด ไม่มีโน้ตลับ</p>
      <ul className={s.list}>
        {TALK_GUIDE.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <fieldset className={s.seen}>
        <legend>ติ๊กเฉพาะข้อที่เห็นหลักฐานแล้ว</legend>
        {STOPS[stop - 1].checks.map((text, i) => (
          <label key={text}>
            <input type="checkbox" checked={seen[i]} onChange={() => check(i as 0 | 1)} />
            {text}
          </label>
        ))}
        {stop === GREEN_STOP && (
          <label>
            <input type="checkbox" checked={green} onChange={() => setGreen(!green)} />
            {STOPS_COPY.green.earned} โดยที่ทีมไม่ได้ตาม
          </label>
        )}
        {waiting && <p className={s.soft}>ติ๊กครบ 2 ข้อ ทีมผ่านสถานีนี้ ถ้าไม่ครบ ทีมแก้แล้วส่งใหม่ได้</p>}
      </fieldset>
      {LINES.map((key) => (
        <label key={key} className={s.line}>
          <span className={s.stepTitle}>{NOTE_LINES[key].label}</span>
          <span className={s.soft}>{NOTE_LINES[key].hint}</span>
          <textarea rows={2} maxLength={LINE_MAX} value={lines[key]} onChange={(e) => setLines({ ...lines, [key]: e.target.value })} />
        </label>
      ))}
      {error && (
        <p className={m.error} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={s.main}>
        ส่งโน้ตถึงทั้งทีม
      </button>
    </form>
  );
}
