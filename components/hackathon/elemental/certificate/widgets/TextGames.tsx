"use client";

import { useLayoutEffect, useRef } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import type { TextQuestion } from "@/lib/hackathon/elemental/feedback";

import { Glyph, display, focusRing, focusStyle, monoStyle } from "./shared";

type Props = { q: TextQuestion; value: string; color: string; labelId: string; onChange: (v: string) => void };

/** A textarea that grows with its text. */
function useAutoGrow(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return ref;
}

/* ------------------------------------------------------------------ */
/* Sentence: finish "ตอนนี้ฉัน ___ ได้แล้ว".                             */
/* ------------------------------------------------------------------ */

export function SentenceText({ q, value, color, labelId, onChange }: Props) {
  const ref = useAutoGrow(value);
  const left = q.max - [...value].length;
  return (
    <div>
      <div className="rounded-2xl px-5 py-5" style={{ backgroundColor: "rgba(243,239,230,0.04)", boxShadow: `inset 0 0 0 1px ${G.ruleSoft}` }}>
        <p className="text-[26px] leading-[1.3]" style={{ ...display, color: G.secondary }} aria-hidden="true">
          {q.prefix}
        </p>
        <textarea
          ref={ref}
          rows={1}
          value={value}
          maxLength={q.max}
          aria-labelledby={labelId}
          aria-describedby={`${labelId}-hint`}
          placeholder="..."
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 block w-full resize-none overflow-hidden border-0 border-b-2 bg-transparent pb-1 text-[24px] leading-[1.35] outline-none placeholder:opacity-40"
          style={{ ...display, fontWeight: 300, color, borderColor: value.trim() ? color : G.outline }}
        />
        <p className="mt-2 text-right text-[26px] leading-[1.3]" style={{ ...display, color: G.secondary }} aria-hidden="true">
          {q.suffix}
        </p>
      </div>
      {q.suggestions && (
        <div className="mt-3 flex flex-wrap gap-2">
          {q.suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(value.trim() ? `${value.trim()} และ${s}` : s)}
              className={`min-h-[40px] rounded-full px-3.5 text-[14px] transition-[background-color] duration-150 active:scale-[0.97] ${focusRing}`}
              style={{ ...focusStyle(), color: G.secondary, boxShadow: `inset 0 0 0 1px ${G.ruleSoft}`, backgroundColor: "rgba(243,239,230,0.03)" }}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
      <p id={`${labelId}-hint`} className="mt-2 flex justify-between gap-3 text-[13px]" style={{ color: G.fine }}>
        <span>{q.hint}</span>
        {left < 80 && <span className="tabular-nums">เหลือ {left}</span>}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bottle: a note on paper; the bottle fills as you write.             */
/* ------------------------------------------------------------------ */

// 9 wide, 14 tall: cork (c), glass (#), liquid fills the inside rows from the bottom.
const BOTTLE_ROWS = ["...ccc...", "...ccc...", "...#.#...", "...#.#...", "..#...#..", ".#.....#.", "#.......#", "#.......#", "#.......#", "#.......#", "#.......#", "#.......#", "#.......#", ".#######."];

function bottleWithLiquid(fill: number): string[] {
  const inside = [6, 7, 8, 9, 10, 11, 12];
  const levels = Math.round(fill * inside.length);
  const wet = new Set(inside.slice(inside.length - levels));
  return BOTTLE_ROWS.map((row, y) => (wet.has(y) ? row.replace(/^#(\.+)#$/, (_, dots: string) => `#${"w".repeat(dots.length)}#`) : row));
}

export function BottleText({ q, value, color, labelId, onChange }: Props) {
  const ref = useAutoGrow(value);
  const used = [...value].length;
  const fill = value.trim() ? Math.max(0.15, Math.min(1, used / 240)) : 0;
  const left = q.max - used;
  return (
    <div className="relative">
      <div
        className="relative rounded-md px-5 pb-5 pt-6 focus-within:ring-2 focus-within:ring-offset-2"
        style={{
          backgroundColor: EL.cream,
          color: EL.ink,
          transform: "rotate(-0.6deg)",
          boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
          ...focusStyle(),
          backgroundImage: "repeating-linear-gradient(180deg, transparent 0 31px, rgba(29,33,31,0.12) 31px 32px)",
          backgroundPositionY: "52px",
        }}
      >
        <p className="text-[18px] italic" style={{ fontFamily: display.fontFamily, color: EL.inkSoft }} aria-hidden="true">
          ถึงทีม Elemental,
        </p>
        <textarea
          ref={ref}
          rows={3}
          value={value}
          maxLength={q.max}
          aria-labelledby={labelId}
          aria-describedby={`${labelId}-hint`}
          placeholder="เขียนได้เลย ทีมงานอ่านทุกขวด"
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 block min-h-[96px] w-full resize-none overflow-hidden bg-transparent pr-12 text-[17px] leading-[32px] outline-none placeholder:text-[rgba(29,33,31,0.4)]"
          style={{ color: EL.ink }}
        />
        {/* The bottle, filling as the note grows. */}
        <div className="absolute -right-2 -top-6 rotate-[14deg]" aria-hidden="true">
          <Glyph rows={bottleWithLiquid(fill)} color="#5a8f8a" palette={{ c: "#a8764a", w: color }} cell={5} />
        </div>
      </div>
      <p id={`${labelId}-hint`} className="mt-3 flex justify-between gap-3 text-[13px]" style={{ color: G.fine }}>
        <span>{q.hint}</span>
        {left < 120 && (
          <span className="tabular-nums" style={monoStyle}>
            เหลือ {left}
          </span>
        )}
      </p>
    </div>
  );
}
