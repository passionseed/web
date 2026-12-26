"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { STOPS } from "@/lib/content/shift-high/stops";
import { hasNewWork, LINE_MAX, workStop } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { cleanLine } from "@/lib/shift-high/teams";

import { BOARD_W, boardHeight, BoardPieces } from "./BoardPieces";
import { LineBox } from "./LineBox";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { HelperSheet } from "./StopHelp";

/**
 * A stand-in for the team's whiteboard, so the preview's path has no gap: read what is there, add a
 * note, go and send. The real board is /whiteboard. `asked` is the stop it was opened from.
 */
export function TeamBoard({ asked, sheet }: { asked: number | null; sheet: boolean }) {
  const { mine: team, board, added, addNote } = useLoop();
  const [text, setText] = useState("");
  const n = asked ?? workStop(team);
  const fresh = hasNewWork(team, added);
  const add = (e: FormEvent) => {
    e.preventDefault();
    const line = cleanLine(text, LINE_MAX);
    if (!line) return;
    addNote(line);
    setText("");
  };
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.stop(n)}>{`สถานี ${n}`}</Back>
      <h1 className={m.title}>บอร์ดของทีม</h1>
      <p className={s.goal}>{STOPS[n - 1].go}</p>
      {board.length > 0 && (
        <svg className={s.sent} viewBox={`0 0 ${BOARD_W} ${boardHeight(board)}`} aria-hidden="true">
          <BoardPieces items={board} />
        </svg>
      )}

      <ul className="sr-only">
        {board.map((item) => (
          <li key={item.id}>{item.text}</li>
        ))}
      </ul>
      {sheet && <HelperSheet stop={n} />}
      <form className={s.addNote} onSubmit={add}>
        <label>
          เพิ่มโน้ต
          <LineBox rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="1 เรื่องต่อ 1 ใบ" />
        </label>
        {/* One main button: the note first, sending once there is something new. */}
        <button type="submit" className={fresh ? s.quiet : s.main}>
          แปะบนบอร์ด
        </button>
      </form>
      {fresh && (
        <Link className={s.main} href={LOOP_ROUTES.send}>
          ส่งให้พี่ดู
        </Link>
      )}
      <p className={s.soft}>บอร์ดจริงวาด วางรูป และวางลิงก์ได้ด้วย</p>
    </div>
  );
}
