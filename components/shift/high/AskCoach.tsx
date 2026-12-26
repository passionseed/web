"use client";

import { Check, Copy } from "lucide-react";
import { useMemo, useState } from "react";

import s from "@/components/shift/high/map/sky.module.css";
import { coachPrompt, type CoachTeam } from "@/lib/shift-high/coachPrompt";

/**
 * ถาม AI for one station, on the board's tools panel, the ดูเพิ่ม drawer and the map's sheet (the
 * viewer's own team only). The whole prompt is shown before it is copied, so the team sees exactly
 * what leaves the site: its project line, the stations it passed, its own latest answer and a
 * sent-back note. Never names or emails. Copy is a DRAFT for Big.
 */
export function AskCoach({ station, team }: { station: number; team: CoachTeam | null }) {
  const text = useMemo(() => coachPrompt(station, team), [station, team]);
  const [copied, setCopied] = useState(false);
  if (!text) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the text box selects all on focus, so it can still be copied by hand.
    }
  };

  return (
    <section className={s.coach} aria-label={`ถาม AI สถานี ${station}`}>
      <p className={s.coachTitle}>ถาม AI</p>
      <p className={s.coachSoft}>ข้อความนี้จะให้ AI สอนแนวคิดของสถานีนี้ แล้วถามเรื่องโปรเจกต์ของทีม โดยไม่ตอบแทน ดูให้ครบก่อนส่ง</p>
      <textarea className={s.coachText} readOnly value={text} rows={7} aria-label="ข้อความที่จะส่งให้ AI" onFocus={(e) => e.currentTarget.select()} />
      <div className={s.coachRow}>
        <button type="button" className={s.coachBtn} data-main="true" onClick={() => void copy()}>
          {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          {copied ? "คัดลอกแล้ว" : "คัดลอก"}
        </button>
      </div>
    </section>
  );
}
