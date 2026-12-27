"use client";

import { useId, useState, type ReactNode } from "react";

import type { SkillLevel } from "@/lib/content/shift-high";

import s from "./curriculum.module.css";

/**
 * A skill's levels as a short ladder: Lv, title and one line each. What a mentor must see sits behind
 * one small toggle, so the ladder reads in seconds. The evidence stays in the DOM, so print shows it.
 */
export function SkillLevels({ levels, children }: { levels: SkillLevel[]; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const maxLevel = levels[levels.length - 1]?.level;

  return (
    <div className={s.ladder} data-open={open ? "" : undefined}>
      <ol id={listId} className={s.levels}>
        {levels.map((lv) => (
          <li key={lv.level} className={s.level}>
            <p className={s.levelLine}>
              <span className={s.lv}>Lv{lv.level}</span> <span className={s.levelTitle}>{lv.title}</span>
              {lv.level === maxLevel && levels.length > 1 && <span className={s.max}>Max</span>}{" "}
              <span className={s.canDo}>{lv.canDo}</span>
            </p>
            <p className={s.evidence}>
              <span className={s.evidenceLabel}>ต้องมี</span> {lv.evidence}
            </p>
          </li>
        ))}
      </ol>
      <div className={s.ladderFoot}>
        <button
          type="button"
          className={s.toggle}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "ซ่อนสิ่งที่ต้องมี" : "ดูว่าต้องมีอะไร"}
          <svg className={s.chev} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {children}
      </div>
    </div>
  );
}
