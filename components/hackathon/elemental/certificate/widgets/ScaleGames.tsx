"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { ELEMENT_ICON_COLOR } from "@/components/hackathon/poster/elemental/element-icons";
import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import type { ScaleQuestion } from "@/lib/hackathon/elemental/feedback";

import { Glyph, ORB_SHADES, PERSON, dim, display, faint, focusRing, focusStyle, monoStyle, radioKeys, seeded } from "./shared";

type Props = { q: ScaleQuestion; value?: number; color: string; labelId: string; onChange: (v: number) => void };

const points = (q: ScaleQuestion) => Array.from({ length: q.max - q.min + 1 }, (_, i) => q.min + i);
const levelWord = (q: ScaleQuestion, v?: number) => (v === undefined ? null : (q.levelsTh?.[v - q.min] ?? String(v)));

/* ------------------------------------------------------------------ */
/* Orb: the Elemental orb lights up from its heart as the score rises. */
/* ------------------------------------------------------------------ */

const ORB_N = 17;

type OrbCell = { x: number; y: number; order: number; color: string };

function orbCells(): OrbCell[] {
  const rnd = seeded("feedback-orb");
  const c = (ORB_N - 1) / 2;
  const cells: (OrbCell & { d: number })[] = [];
  for (let y = 0; y < ORB_N; y++) {
    for (let x = 0; x < ORB_N; x++) {
      const d = Math.hypot(x - c, y - c);
      if (d > c + 0.45) continue;
      // The gutter cross of the key art.
      if (x === c || y === c) continue;
      const quarter = y < c ? (x < c ? "air" : "fire") : x < c ? "water" : "earth";
      const shades = ORB_SHADES[quarter];
      cells.push({ x, y, order: 0, d: d + rnd() * 2.2, color: shades[Math.floor(rnd() * shades.length)] });
    }
  }
  cells.sort((a, b) => a.d - b.d);
  return cells.map((cell, order) => ({ x: cell.x, y: cell.y, color: cell.color, order }));
}

export function OrbScale({ q, value, labelId, onChange }: Props) {
  const cells = useMemo(orbCells, []);
  const group = useRef<HTMLDivElement>(null);
  const vals = points(q);
  const lit = value === undefined ? 0 : Math.round((cells.length * (value - q.min + 1)) / vals.length);
  const word = levelWord(q, value);
  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <svg width={208} height={208} viewBox={`-1 -1 ${ORB_N + 2} ${ORB_N + 2}`} shapeRendering="crispEdges" aria-hidden="true" className="block overflow-visible">
          {value !== undefined && value - q.min + 1 === vals.length && (
            <circle cx={(ORB_N - 1) / 2 + 0.5} cy={(ORB_N - 1) / 2 + 0.5} r={ORB_N / 2} fill="#ffcf6e" opacity={0.18} style={{ filter: "blur(2.5px)" }} />
          )}
          {cells.map((cell) => {
            const on = cell.order < lit;
            return (
              <rect
                key={`${cell.x}-${cell.y}`}
                x={cell.x}
                y={cell.y}
                width={1}
                height={1}
                fill={on ? cell.color : dim}
                style={{ transition: "fill 260ms ease-out", transitionDelay: on ? `${Math.min(cell.order * 3, 700)}ms` : "0ms" }}
              />
            );
          })}
        </svg>
      </div>
      <p className="mt-3 min-h-[44px] text-[34px] leading-[1.25]" style={{ ...display, color: word ? G.text : G.fine }} aria-live="polite">
        {word ?? "แตะเพื่อจุดไฟ"}
      </p>
      <div ref={group} role="radiogroup" aria-labelledby={labelId} className="mt-3 grid w-full max-w-[360px] grid-cols-5 gap-2" onKeyDown={radioKeys(vals, value, onChange, group)}>
        {vals.map((p, i) => {
          const on = value !== undefined && p <= value;
          const picked = value === p;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={picked}
              tabIndex={picked || (value === undefined && i === 0) ? 0 : -1}
              aria-label={`${p} ${q.levelsTh?.[i] ?? ""}`}
              onClick={() => onChange(p)}
              className={`flex h-12 items-center justify-center rounded-lg text-[16px] tabular-nums transition-[background-color,color,transform] duration-200 active:scale-95 ${focusRing}`}
              style={{
                ...focusStyle(),
                ...monoStyle,
                backgroundColor: on ? ["#a9b3b6", "#c9c38f", "#3fb8a2", "#f2862e", "#ffcf6e"][i] : "rgba(243,239,230,0.06)",
                color: on ? G.bg : G.text,
                fontWeight: picked ? 700 : 400,
                transform: picked ? "translateY(-2px)" : undefined,
              }}
            >
              {p}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex w-full max-w-[360px] justify-between text-[13px]" style={{ color: G.fine }} aria-hidden="true">
        <span>{q.lowTh}</span>
        <span>{q.highTh}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Friends: drag across, friends walk onto the island.                 */
/* ------------------------------------------------------------------ */

const FRIEND_COLORS = [ELEMENT_ICON_COLOR.water, ELEMENT_ICON_COLOR.fire, ELEMENT_ICON_COLOR.air, ELEMENT_ICON_COLOR.earth, ELEMENT_ICON_COLOR.aether];

function friendsWord(v?: number): string {
  if (v === undefined) return "ลากหรือแตะเพื่อน";
  if (v === 0) return "ไม่ชวนเลย";
  if (v <= 3) return "คงไม่ชวน";
  if (v <= 6) return "อาจจะชวน";
  if (v <= 8) return "น่าจะชวน";
  return "ชวนแน่นอน";
}

export function FriendsScale({ q, value, labelId, onChange }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const count = q.max - q.min;

  function fromPointer(e: ReactPointerEvent) {
    const r = row.current?.getBoundingClientRect();
    if (!r) return;
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
    const seg = r.width / count;
    const v = x < seg * 0.3 ? q.min : Math.min(q.max, Math.ceil(x / seg));
    if (v !== value) onChange(v);
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[34px] leading-[1.25] tabular-nums" style={{ ...display, color: value === undefined ? G.fine : G.text }} aria-hidden="true">
          {value === undefined ? "?" : value}
          <span className="text-[18px]" style={{ color: G.fine }}>
            {" "}
            / {q.max}
          </span>
        </p>
        <p className="text-[16px]" style={{ color: value === undefined ? G.fine : G.secondary }} aria-hidden="true">
          {friendsWord(value)}
        </p>
      </div>
      <div
        ref={row}
        role="slider"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-valuemin={q.min}
        aria-valuemax={q.max}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value === undefined ? "ยังไม่ได้เลือก" : `${value} จาก ${q.max}, ${friendsWord(value)}`}
        onKeyDown={(e) => {
          const v = value ?? Math.round((q.min + q.max) / 2);
          let next: number | null = null;
          if (e.key === "ArrowRight" || e.key === "ArrowUp") next = Math.min(q.max, value === undefined ? v : v + 1);
          else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = Math.max(q.min, value === undefined ? v : v - 1);
          else if (e.key === "Home") next = q.min;
          else if (e.key === "End") next = q.max;
          if (next === null) return;
          e.preventDefault();
          onChange(next);
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          fromPointer(e);
        }}
        onPointerMove={(e) => dragging && fromPointer(e)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        className={`relative mt-4 cursor-pointer touch-none select-none rounded-xl pb-3 pt-6 ${focusRing}`}
        style={focusStyle()}
      >
        <div className="grid grid-cols-10 items-end gap-0.5">
          {Array.from({ length: count }, (_, i) => {
            const on = value !== undefined && i < value;
            const color = FRIEND_COLORS[i % FRIEND_COLORS.length];
            return (
              <div key={i} className="flex justify-center" style={{ transform: on ? "translateY(-6px)" : "translateY(0)", transition: `transform 280ms cubic-bezier(.3,1.6,.5,1) ${on ? i * 25 : 0}ms` }}>
                <Glyph rows={PERSON} color={on ? color : faint} cell={4} />
              </div>
            );
          })}
        </div>
        {/* The island the friends stand on. */}
        <div className="mt-1 h-3 rounded-sm" style={{ background: "repeating-linear-gradient(90deg, #3b6b3a 0 6px, #4d8a43 6px 12px)", opacity: value ? 0.9 : 0.35 }} aria-hidden="true" />
        <div className="h-2 rounded-b-sm" style={{ background: "repeating-linear-gradient(90deg, #7f4a24 0 6px, #6a3d1e 6px 12px)", opacity: value ? 0.9 : 0.35 }} aria-hidden="true" />
      </div>
      <div className="mt-2 flex justify-between gap-3 text-[13px]" style={{ color: G.fine }}>
        <button type="button" onClick={() => onChange(q.min)} className={`min-h-[36px] rounded-md underline underline-offset-4 ${focusRing}`} style={focusStyle()}>
          {q.min} {q.lowTh}
        </button>
        <span className="self-center">
          {q.max} {q.highTh}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stairs: how high you'd climb on your own.                           */
/* ------------------------------------------------------------------ */

export function StairsScale({ q, value, color, labelId, onChange }: Props) {
  const group = useRef<HTMLDivElement>(null);
  const vals = points(q);
  const word = levelWord(q, value);
  const idx = value === undefined ? -1 : value - q.min;
  const stepH = (i: number) => 28 + i * 22;
  return (
    <div>
      <p className="min-h-[44px] text-[34px] leading-[1.25]" style={{ ...display, color: word ? G.text : G.fine }} aria-live="polite">
        {word ?? "แตะขั้นที่ใช่"}
      </p>
      <div ref={group} role="radiogroup" aria-labelledby={labelId} className="relative mt-10 grid grid-cols-5 items-end gap-1.5" onKeyDown={radioKeys(vals, value, onChange, group)}>
        {/* The climber, standing on the picked step. */}
        <div
          className="pointer-events-none absolute bottom-0 z-10"
          style={{
            left: `${((Math.max(0, idx) + 0.5) / vals.length) * 100}%`,
            transform: `translate(-50%, ${idx < 0 ? 0 : -stepH(idx)}px)`,
            opacity: idx < 0 ? 0 : 1,
            transition: "transform 420ms cubic-bezier(.3,1.4,.5,1), left 420ms cubic-bezier(.3,1.2,.5,1), opacity 200ms",
          }}
          aria-hidden="true"
        >
          <Glyph rows={PERSON} color={G.text} cell={5} />
        </div>
        {vals.map((p, i) => {
          const on = idx >= i;
          const picked = idx === i;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={picked}
              tabIndex={picked || (idx < 0 && i === 0) ? 0 : -1}
              aria-label={`${p} ${q.levelsTh?.[i] ?? ""}`}
              onClick={() => onChange(p)}
              className={`flex items-start justify-center rounded-t-md pt-2 text-[13px] tabular-nums transition-[background-color,color] duration-300 ${focusRing}`}
              style={{
                ...focusStyle(),
                ...monoStyle,
                height: stepH(i),
                backgroundColor: on ? color : "rgba(243,239,230,0.07)",
                backgroundImage: on ? "linear-gradient(180deg, rgba(255,255,255,0.18) 0 4px, transparent 4px)" : undefined,
                color: on ? G.bg : G.fine,
                transitionDelay: on ? `${i * 60}ms` : "0ms",
              }}
            >
              {p}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[13px]" style={{ color: G.fine }} aria-hidden="true">
        <span>{q.lowTh}</span>
        <span>{q.highTh}</span>
      </div>
    </div>
  );
}
