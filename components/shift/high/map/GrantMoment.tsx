"use client";

import { useEffect, useRef, useState } from "react";

import type { Skill } from "@/lib/content/shift-high/types";
import type { SkillGrant } from "@/lib/shift-high/progress";

import s from "./sky.module.css";
import { SkillBadge } from "./SkySheet";

const levelName = (skill: Skill, n: number) => (n === skill.levels.length ? "MAX" : `Lv${n}`);

/**
 * The moment a student first sees a level a mentor granted: the skill's ring settles in its new
 * segment, and the card opens on what the mentor saw ("พี่เห็น: ..."), the level and the date.
 * Under a second, no confetti; a light tap of vibration where the phone has it. Readers who ask
 * for less motion get the card and the ring as they end, with nothing moving.
 */
export function GrantMoment({
  grant,
  skill,
  level,
  onSee,
  onClose,
}: {
  grant: SkillGrant;
  skill: Skill;
  /** The skill's level now, so the ring shows every segment the student has. */
  level: number;
  onSee: () => void;
  onClose: () => void;
}) {
  const [settled, setSettled] = useState(false);
  const see = useRef<HTMLButtonElement>(null);
  const title = skill.levels[grant.level - 1]?.title;
  const date = new Date(grant.createdAt).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });

  useEffect(() => {
    see.current?.focus({ preventScroll: true });
    // Two frames, so the ring is painted unsettled before it settles.
    let frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => setSettled(true));
    });
    // A tap the student can feel, only where the browser allows it (after they have touched the page).
    const nav = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
    if (typeof nav.vibrate === "function" && nav.userActivation?.hasBeenActive !== false) {
      try {
        nav.vibrate(14);
      } catch {}
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className={s.moment} data-settled={settled ? "true" : "false"}>
      <button type="button" className={s.momentScrim} aria-label="ปิด" tabIndex={-1} onClick={onClose} />
      <section className={s.momentCard} role="dialog" aria-modal="true" aria-labelledby="grant-moment-title">
        <div className={s.momentHead}>
          <SkillBadge skill={skill} level={Math.max(level, grant.level)} fresh={grant.level} size={64} />
          <div>
            <h2 id="grant-moment-title" className={s.momentTitle}>
              {skill.name}
            </h2>
            <p className={s.sheetMeta}>{`${levelName(skill, grant.level)}${title ? ` · ${title}` : ""}`}</p>
            <p className={s.sheetMeta}>{date}</p>
          </div>
        </div>
        <p className={s.momentNote}>{`พี่เห็น: ${grant.evidence}`}</p>
        <div className={s.momentActions}>
          <button ref={see} type="button" className={`${s.btn} ${s.wideBtn}`} onClick={onSee}>
            ดูสกิลนี้
          </button>
          <button type="button" className={s.quiet} onClick={onClose}>
            ไว้ทีหลัง
          </button>
        </div>
      </section>
    </div>
  );
}
