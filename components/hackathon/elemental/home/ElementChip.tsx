"use client";

import { useState } from "react";

import { EL, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENT_KEYS, ELEMENT_SAVE_PATH, elementTh, type ElementKey } from "@/lib/hackathon/elemental/team-element";

/**
 * "ธาตุ: ไฟ · เปลี่ยน" in the home's header: the team's element, a soft
 * preference any member can change any time, never a step (Big, 2026-11-30).
 * Saving goes to the team-element API from its own pull request
 * (lib/hackathon/elemental/team-element.ts); the demo keeps it in the page.
 * dark: on the lobby's dark ground (the home's team-name header).
 */
export function ElementChip({ token, initial, demo, dark }: { token: string; initial: ElementKey | null; demo?: boolean; dark?: boolean }) {
  const [element, setElement] = useState(initial);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  async function pick(next: ElementKey) {
    const before = element;
    setElement(next);
    setOpen(false);
    setFailed(false);
    if (demo) return;
    try {
      const res = await fetch(ELEMENT_SAVE_PATH(token), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ element: next }),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch {
      setElement(before);
      setFailed(true);
    }
  }

  const chip = "inline-flex items-center rounded-full px-3 py-1 text-sm";
  const line = (alpha: number) => `inset 0 0 0 1px ${dark ? `rgba(243,239,230,${alpha + 0.1})` : `rgba(29,33,31,${alpha})`}`;
  const soft = dark ? EL_GROUND.secondary : EL.inkSoft;
  const picked = dark ? { backgroundColor: EL.cream, color: EL.ink } : { backgroundColor: EL.ink, color: EL.cream };
  // DRAFT copy
  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={chip}
        style={{ boxShadow: line(0.3) }}
      >
        ธาตุ: {element ? elementTh(element) : "ยังไม่เลือก"} <span style={{ color: soft }}>&nbsp;· {element ? "เปลี่ยน" : "เลือก"}</span>
      </button>
      {open &&
        ELEMENT_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => pick(k)}
            aria-pressed={k === element}
            className={chip}
            style={k === element ? picked : { boxShadow: line(0.18) }}
          >
            {elementTh(k)}
          </button>
        ))}
      {failed && (
        <span className="text-sm" style={{ color: EL.flame }} role="alert">
          บันทึกไม่สำเร็จ ลองอีกครั้ง
        </span>
      )}
    </div>
  );
}
