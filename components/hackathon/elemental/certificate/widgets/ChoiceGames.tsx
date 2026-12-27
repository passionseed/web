"use client";

import { useRef } from "react";

import { ElementIcon } from "@/components/hackathon/poster/elemental/element-icons";
import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import type { ChoiceQuestion } from "@/lib/hackathon/elemental/feedback";

import { Glyph, PERSON, faint, focusRing, focusStyle, monoStyle, radioKeys, useAnchors } from "./shared";

type Props = { q: ChoiceQuestion; value?: string; color: string; labelId: string; onChange: (v: string) => void };

/* ------------------------------------------------------------------ */
/* Trail: the project walks from idea to people using it.              */
/* ------------------------------------------------------------------ */

const TRAIL_ROW = 68;
const TRAIL_NOTES: Record<string, string> = {
  idea: "ยังอยู่บนกระดาษ",
  prototype: "จับต้องได้ แต่ยังไม่เสร็จ",
  working: "เปิดใช้ได้จริง",
  tested: "ปลายทางของรอบนี้",
};

export function TrailChoice({ q, value, color, labelId, onChange }: Props) {
  const group = useRef<HTMLDivElement>(null);
  const stations = q.options.filter((o) => o.value !== "unsure");
  const unsure = q.options.find((o) => o.value === "unsure");
  const values = q.options.map((o) => o.value);
  const idx = stations.findIndex((o) => o.value === value);
  const center = (i: number) => i * TRAIL_ROW + TRAIL_ROW / 2;
  return (
    <div ref={group} role="radiogroup" aria-labelledby={labelId} onKeyDown={radioKeys(values, value, onChange, group)}>
      <div className="relative" style={{ height: stations.length * TRAIL_ROW }}>
        {/* The trail: dotted ahead, lit up to where the team got. */}
        <div
          className="absolute left-[19px] w-[4px]"
          style={{ top: center(0), height: center(stations.length - 1) - center(0), backgroundImage: `repeating-linear-gradient(180deg, ${faint} 0 6px, transparent 6px 12px)` }}
          aria-hidden="true"
        />
        <div
          className="absolute left-[19px] w-[4px] rounded-full"
          style={{
            top: center(0),
            height: idx < 0 ? 0 : center(idx) - center(0),
            backgroundColor: color,
            boxShadow: `0 0 12px ${color}`,
            transition: "height 520ms cubic-bezier(.4,0,.2,1)",
          }}
          aria-hidden="true"
        />
        {/* The walker. */}
        <div
          className="pointer-events-none absolute left-[8px] z-10"
          style={{ top: 0, transform: `translateY(${(idx < 0 ? center(0) : center(idx)) - 13}px)`, opacity: idx < 0 ? 0 : 1, transition: "transform 520ms cubic-bezier(.4,0,.2,1), opacity 200ms" }}
          aria-hidden="true"
        >
          <span className="flex h-[26px] w-[26px] items-center justify-center rounded-md" style={{ backgroundColor: G.bg, boxShadow: `0 0 0 2px ${color}` }}>
            <ElementIcon element="air" size={16} color={color} />
          </span>
        </div>
        {stations.map((o, i) => {
          const picked = value === o.value;
          const passed = idx >= i;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={picked}
              tabIndex={picked || (value === undefined && i === 0) ? 0 : -1}
              onClick={() => onChange(o.value)}
              className={`absolute inset-x-0 flex items-center gap-4 rounded-xl pl-[52px] pr-3 text-left ${focusRing}`}
              style={{ ...focusStyle(), top: i * TRAIL_ROW, height: TRAIL_ROW }}
            >
              {/* The station's marker, under the walker. */}
              <span
                className="absolute left-[13px] h-[16px] w-[16px] rounded-[3px] transition-[background-color,box-shadow] duration-300"
                style={{ backgroundColor: passed ? color : G.bg, boxShadow: `inset 0 0 0 2px ${passed ? color : faint}`, transitionDelay: passed ? `${i * 120}ms` : "0ms" }}
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-[17px] leading-snug" style={{ color: picked ? G.text : passed ? G.secondary : G.text, fontWeight: picked ? 600 : 400 }}>
                  {o.th}
                </span>
                <span className="block text-[12px]" style={{ ...monoStyle, color: picked ? color : G.fine }}>
                  {String(i + 1).padStart(2, "0")} · {TRAIL_NOTES[o.value] ?? ""}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {unsure && (
        <button
          type="button"
          role="radio"
          aria-checked={value === unsure.value}
          tabIndex={value === unsure.value ? 0 : -1}
          onClick={() => onChange(unsure.value)}
          className={`mt-2 min-h-[44px] rounded-full px-4 text-[15px] transition-[background-color,box-shadow] duration-200 ${focusRing}`}
          style={{ ...focusStyle(), color: G.text, boxShadow: `inset 0 0 0 ${value === unsure.value ? 2 : 1}px ${value === unsure.value ? color : G.ruleSoft}`, backgroundColor: value === unsure.value ? "rgba(243,239,230,0.08)" : "transparent" }}
        >
          {unsure.th}
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fork: four roads from where the student stands.                     */
/* ------------------------------------------------------------------ */

const FORK_GLYPHS: Record<string, readonly string[]> = {
  // A flag: our team's own project.
  own: ["#.....", "####..", "#####.", "####..", "#.....", "#.....", "#....."],
  // A sprout: something new.
  new: ["..#.#..", "...#...", ".#.#.#.", "..###..", "...#...", "...#...", ".#####."],
  // Two friends.
  join: [".##...##.", ".##...##.", "..#...#..", "#####.###", "..#...#..", ".#.#.#.#.", "#...##..#"],
  // A campfire: rest first.
  not_now: ["...#...", "..##...", "..###..", ".#####.", "...#...", "#.#.#.#", ".#####."],
};

export function ForkChoice({ q, value, color, labelId, onChange }: Props) {
  const group = useRef<HTMLDivElement>(null);
  const rects = useAnchors(group, `${q.options.length}`);
  const values = q.options.map((o) => o.value);
  const you = rects.you;
  return (
    <div ref={group} role="radiogroup" aria-labelledby={labelId} onKeyDown={radioKeys(values, value, onChange, group)} className="relative">
      <div className="grid grid-cols-2 gap-3">
        {q.options.map((o, i) => {
          const picked = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={picked}
              tabIndex={picked || (value === undefined && i === 0) ? 0 : -1}
              data-anchor={`dest-${o.value}`}
              onClick={() => onChange(o.value)}
              className={`relative z-10 flex min-h-[104px] flex-col items-center justify-center gap-2.5 rounded-xl px-3 py-4 text-center transition-[background-color,box-shadow,transform] duration-200 active:scale-[0.98] ${focusRing}`}
              style={{
                ...focusStyle(),
                // Solid, so the roads run behind the cards.
                backgroundColor: picked ? "#1c1830" : "#151614",
                boxShadow: `inset 0 0 0 ${picked ? 2 : 1}px ${picked ? color : G.ruleSoft}`,
                transform: picked ? "translateY(-2px)" : undefined,
              }}
            >
              <Glyph rows={FORK_GLYPHS[o.value] ?? FORK_GLYPHS.own} color={picked ? color : G.secondary} cell={4} />
              <span className="text-[16px] leading-snug" style={{ color: G.text, fontWeight: picked ? 600 : 400 }}>
                {o.th}
              </span>
            </button>
          );
        })}
      </div>
      {/* Where the student stands now. */}
      <div className="mt-12 flex flex-col items-center gap-1" aria-hidden="true">
        <span data-anchor="you">
          <Glyph rows={PERSON} color={value ? color : G.secondary} cell={5} />
        </span>
        <span className="text-[12px]" style={{ ...monoStyle, color: G.fine }}>
          [ ตอนนี้ ]
        </span>
      </div>
      {/* The roads, drawn under the cards. */}
      {you && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          {q.options.map((o) => {
            const d = rects[`dest-${o.value}`];
            if (!d) return null;
            const sx = you.x + you.w / 2;
            const sy = you.y - 4;
            const ex = d.x + d.w / 2;
            const ey = d.y + d.h;
            const midY = (sy + ey) / 2;
            const path = `M ${sx} ${sy} C ${sx} ${midY}, ${ex} ${midY}, ${ex} ${ey}`;
            const picked = value === o.value;
            return (
              <path
                key={o.value}
                d={path}
                fill="none"
                stroke={picked ? color : faint}
                strokeWidth={picked ? 4 : 2}
                strokeDasharray={picked ? "8 6" : "3 7"}
                strokeLinecap="square"
                className={picked ? "motion-safe:animate-[elRoad_900ms_linear_infinite]" : undefined}
                style={{ transition: "stroke 300ms" }}
              />
            );
          })}
        </svg>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hands: how high the hand goes.                                      */
/* ------------------------------------------------------------------ */

const HANDS: Record<string, readonly string[]> = {
  yes: ["#.......#", "#..###..#", ".#.###.#.", "..#.#.#..", "...###...", "....#....", "....#....", "...#.#...", "..#...#..", "..#...#.."],
  maybe: ["........#", "...###..#", "...###.#.", "....#.#..", "..####...", ".#..#....", "....#....", "...#.#...", "..#...#..", "..#...#.."],
  unsure: [".........", "...###...", "...###...", "#...#...#", ".#######.", "....#....", "....#....", "...#.#...", "..#...#..", "..#...#.."],
  no: [".........", "...###...", "...###...", "....#....", "..#####..", ".#..#..#.", "....#....", "...#.#...", "..#...#..", "..#...#.."],
};

export function HandsChoice({ q, value, color, labelId, onChange }: Props) {
  const group = useRef<HTMLDivElement>(null);
  const values = q.options.map((o) => o.value);
  return (
    <div ref={group} role="radiogroup" aria-labelledby={labelId} onKeyDown={radioKeys(values, value, onChange, group)} className="grid grid-cols-4 gap-2">
      {q.options.map((o, i) => {
        const picked = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={picked}
            tabIndex={picked || (value === undefined && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`flex flex-col items-center gap-2.5 rounded-xl px-1 pb-3 pt-4 transition-[background-color,box-shadow] duration-200 ${focusRing}`}
            style={{ ...focusStyle(), backgroundColor: picked ? "rgba(157,123,255,0.14)" : "rgba(243,239,230,0.04)", boxShadow: `inset 0 0 0 ${picked ? 2 : 1}px ${picked ? color : G.ruleSoft}` }}
          >
            <span className={picked ? "motion-safe:animate-[elHop_420ms_cubic-bezier(.3,1.6,.5,1)]" : undefined} key={picked ? "on" : "off"}>
              <Glyph rows={HANDS[o.value] ?? HANDS.no} color={picked ? color : G.secondary} cell={4} />
            </span>
            <span className="text-[14px] leading-snug" style={{ color: G.text, fontWeight: picked ? 600 : 400 }}>
              {o.th}
            </span>
          </button>
        );
      })}
    </div>
  );
}
