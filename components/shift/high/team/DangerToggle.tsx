"use client";

import { useState, useTransition } from "react";

import { setMyDanger } from "@/app/shift-high/team/actions";
import m from "@/components/shift/high/map/map.module.css";
import { DANGER_NOTE_MAX } from "@/lib/shift-high/teams";

import s from "./team.module.css";

/**
 * The black hole (หลุมดำ): a stuck or pivoting team parks its ship there so mentors see it first.
 * Deck copy (21 Dec): "จอดยานที่หลุมดำ พี่จะเห็นแล้วเข้าไปช่วย".
 */
export function DangerToggle({ on, note }: { on: boolean; note: string | null }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = (next: boolean) =>
    start(async () => {
      setError(null);
      const result = await setMyDanger(next, next ? text : undefined);
      if (result.ok) setOpen(false);
      else setError(result.error);
    });

  return (
    <div className={s.hole}>
      {/* When parked, the page already draws the black hole large at the top. */}
      {!on && <span className={s.holeArt} aria-hidden />}
      <div style={{ flex: 1 }}>
        {on ? (
          <>
            <p className={m.p}>ยานของทีมจอดอยู่ที่หลุมดำ พี่ๆ เห็นแล้วจะเข้าไปช่วย</p>
            {note && <p className={s.note}>{note}</p>}
            <div className={s.row}>
              <button type="button" className={`${m.btn} ${m.ghost} ${s.tap}`} disabled={pending} onClick={() => save(false)}>
                ออกจากหลุมดำ
              </button>
            </div>
          </>
        ) : (
          <>
            <p className={m.p}>ติดอยู่ หรือกำลังเปลี่ยนทาง? จอดยานที่หลุมดำ พี่จะเห็นแล้วเข้าไปช่วย</p>
            {open ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save(true);
                }}
              >
                <label className={s.field}>
                  <span>ติดตรงไหน (ไม่ใส่ก็ได้)</span>
                  <input className={m.input} value={text} maxLength={DANGER_NOTE_MAX} onChange={(e) => setText(e.target.value)} autoFocus />
                </label>
                <div className={s.row}>
                  <button type="submit" className={`${m.btn} ${s.tap}`} disabled={pending}>
                    จอดยานที่หลุมดำ
                  </button>
                  <button type="button" className={`${m.btn} ${m.ghost} ${s.tap}`} onClick={() => setOpen(false)}>
                    ยกเลิก
                  </button>
                </div>
              </form>
            ) : (
              <div className={s.row}>
                <button type="button" className={`${m.btn} ${m.ghost} ${s.tap}`} onClick={() => setOpen(true)}>
                  จอดยานที่หลุมดำ
                </button>
              </div>
            )}
          </>
        )}
        {error && <p className={m.error}>{error}</p>}
      </div>
    </div>
  );
}
