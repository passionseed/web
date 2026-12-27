"use client";

import { useState, useTransition } from "react";

import { reviewAnswer } from "@/app/shift-high/team/actions";
import m from "@/components/shift/high/map/map.module.css";
import { REVIEW_NOTE_MAX } from "@/lib/shift-high/teams";

import s from "./team.module.css";

/**
 * Approve (the ship moves one station on) or send back. Sending back needs a note; the whole
 * team reads it on its board and team page. Ask, don't tell: point at what to look at again.
 */
export function ReviewForm({ submissionId }: { submissionId: string }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const review = (approve: boolean) =>
    start(async () => {
      setError(null);
      const result = await reviewAnswer({ submissionId, approve, note });
      if (!result.ok) setError(result.error);
    });

  return (
    <div>
      <label className={s.field} style={{ maxWidth: "none" }}>
        <span>โน้ตถึงทีม (ต้องมีถ้าส่งกลับ ทั้งทีมเห็น)</span>
        <textarea
          className={`${m.input} ${s.textarea}`}
          value={note}
          maxLength={REVIEW_NOTE_MAX}
          onChange={(e) => setNote(e.target.value)}
          placeholder="ถามแทนบอก เช่น คำพูดนี้มาจากใคร เกิดขึ้นเมื่อไหร่"
        />
      </label>
      <div className={s.row}>
        <button type="button" className={m.btn} disabled={pending} onClick={() => review(true)}>
          ผ่าน ยานไปสถานีต่อไป
        </button>
        <button type="button" className={`${m.btn} ${m.ghost}`} disabled={pending || !note.trim()} onClick={() => review(false)}>
          ส่งกลับพร้อมโน้ต
        </button>
      </div>
      {error && <p className={m.error}>{error}</p>}
    </div>
  );
}
