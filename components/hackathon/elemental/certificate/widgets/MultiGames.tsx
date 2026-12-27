"use client";

import { Plus, X } from "lucide-react";
import { useRef, useState } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import type { MultiQuestion, ReasonOption, TextQuestion } from "@/lib/hackathon/elemental/feedback";

import { FLAME, Glyph, faint, focusRing, focusStyle, monoStyle, useAnchors } from "./shared";

type Props = { q: MultiQuestion; value: string[]; color: string; labelId: string; onChange: (v: string[]) => void };

function toggle(value: string[], v: string, max: number): string[] | null {
  if (value.includes(v)) return value.filter((x) => x !== v);
  if (value.length >= max) return null;
  return [...value, v];
}

/* ------------------------------------------------------------------ */
/* Reason map: what you liked on one side, what got in the way on the  */
/* other, each pick drawn as a line back to the centre.                */
/* ------------------------------------------------------------------ */

const LIKE = "#8fe0a0";
const BLOCK = EL.flameLight;

export function ReasonMap({
  q,
  value,
  labelId,
  onChange,
  center,
  other,
  onOtherChange,
}: Props & { center: string | null; other?: { q: TextQuestion; value: string }; onOtherChange?: (v: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const [bump, setBump] = useState<string | null>(null);
  const otherText = other?.value.trim() ?? "";
  const rects = useAnchors(box, `${value.join(",")}|${editing}|${otherText.length > 0}`);
  const options = q.options as readonly ReasonOption[];
  const like = options.filter((o) => o.side === "like");
  const block = options.filter((o) => o.side === "block");
  const full = value.length >= q.max;

  function pick(v: string) {
    const next = toggle(value, v, q.max);
    if (next) onChange(next);
    else {
      // Full: the counter shakes instead of a silent no.
      setBump(v);
      window.setTimeout(() => setBump(null), 420);
    }
  }

  const hub = rects.hub;
  const lines = [...value.map((v) => ({ key: v, side: options.find((o) => o.value === v)?.side ?? "like" })), ...(otherText ? [{ key: "other", side: "other" as const }] : [])];

  const chip = (o: ReasonOption) => {
    const on = value.includes(o.value);
    const tone = o.side === "like" ? LIKE : BLOCK;
    return (
      <button
        key={o.value}
        type="button"
        aria-pressed={on}
        aria-disabled={!on && full}
        data-anchor={o.value}
        onClick={() => pick(o.value)}
        className={`relative z-10 w-full rounded-lg px-3 py-2.5 text-[14px] leading-snug transition-[background-color,box-shadow,color,transform] duration-200 active:scale-[0.97] ${focusRing} ${bump === o.value ? "motion-safe:animate-[elShake_380ms_ease-in-out]" : ""}`}
        style={{
          ...focusStyle(),
          textAlign: o.side === "like" ? "right" : "left",
          backgroundColor: on ? tone : "rgba(243,239,230,0.05)",
          color: on ? G.bg : !on && full ? G.fine : G.text,
          fontWeight: on ? 600 : 400,
          boxShadow: on ? `0 0 16px ${tone}55` : `inset 0 0 0 1px ${G.ruleSoft}`,
        }}
      >
        {o.th}
      </button>
    );
  };

  return (
    <div>
      <p className="mb-4 text-[14px]" style={{ color: G.fine }} aria-live="polite">
        {q.hint} ·{" "}
        <span className={bump ? "motion-safe:animate-[elShake_380ms_ease-in-out] inline-block" : "inline-block"} style={{ color: full ? G.text : G.fine, fontWeight: full ? 600 : 400 }}>
          โยงแล้ว {value.length}/{q.max}
        </span>
      </p>
      <div ref={box} className="relative" role="group" aria-labelledby={labelId}>
        {/* The hub: how the student scored it. */}
        <div className="flex justify-center">
          <div data-anchor="hub" className="relative z-10 rounded-full px-5 py-2.5 text-center" style={{ backgroundColor: G.bg, boxShadow: `inset 0 0 0 1.5px ${G.outline}` }}>
            <span className="block text-[11px]" style={{ ...monoStyle, color: G.fine }}>
              [ ELEMENTAL ]
            </span>
            <span className="block text-[17px]" style={{ color: G.text }}>
              {center ?? "ของเรา"}
            </span>
          </div>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-x-10">
          <div className="grid content-start gap-2">
            <p className="mb-1 text-right text-[12px]" style={{ ...monoStyle, color: LIKE }}>
              [ ที่ชอบ ]
            </p>
            {like.map(chip)}
          </div>
          <div className="grid content-start gap-2">
            <p className="mb-1 text-[12px]" style={{ ...monoStyle, color: BLOCK }}>
              [ ที่ติด ]
            </p>
            {block.map(chip)}
          </div>
        </div>

        {/* The student's own node. */}
        {other && onOtherChange && (
          <div className="mt-5 flex justify-center">
            {editing || otherText ? (
              <div data-anchor="other" className="relative z-10 flex w-full max-w-[300px] items-center gap-1 rounded-lg px-2" style={{ backgroundColor: G.bg, boxShadow: `inset 0 0 0 1.5px ${otherText ? G.text : G.outline}` }}>
                <input
                  autoFocus={editing}
                  value={other.value}
                  maxLength={other.q.max}
                  onChange={(e) => onOtherChange(e.target.value)}
                  onBlur={() => setEditing(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                  }}
                  placeholder="เหตุผลของเราเอง"
                  aria-label={other.q.th}
                  className="min-h-[44px] w-full bg-transparent px-2 text-center text-[15px] outline-none placeholder:opacity-50"
                  style={{ color: G.text }}
                />
                {otherText && (
                  <button type="button" onClick={() => onOtherChange("")} aria-label="ลบเหตุผลนี้" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${focusRing}`} style={{ ...focusStyle(), color: G.fine }}>
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className={`relative z-10 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-[14px] ${focusRing}`}
                style={{ ...focusStyle(), backgroundColor: G.bg, color: G.secondary, boxShadow: `inset 0 0 0 1px ${G.ruleSoft}`, borderStyle: "dashed" }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {other.q.hint}
              </button>
            )}
          </div>
        )}

        {/* The lines, under the nodes. */}
        {hub && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            {lines.map(({ key, side }, i) => {
              const r = rects[key];
              if (!r) return null;
              // Each line gets its own lane in the channel: likes left of centre, blocks right.
              const lane = lines.slice(0, i).filter((l) => l.side === side).length;
              const sx = hub.x + hub.w / 2 + (side === "like" ? -(5 + lane * 4) : side === "block" ? 5 + lane * 4 : 0);
              const sy = hub.y + hub.h;
              const tone = side === "like" ? LIKE : side === "block" ? BLOCK : G.text;
              // Down the channel between the columns, then out to the chip's inner edge.
              const ex = side === "like" ? r.x + r.w : side === "block" ? r.x : r.x + r.w / 2;
              const ey = side === "other" ? r.y : r.y + r.h / 2;
              const path = side === "other" ? `M ${sx} ${sy} L ${sx} ${ey}` : `M ${sx} ${sy} C ${sx} ${ey}, ${sx} ${ey}, ${ex} ${ey}`;
              return (
                <path
                  key={key}
                  d={path}
                  pathLength={1}
                  fill="none"
                  stroke={tone}
                  strokeWidth={2}
                  strokeDasharray={side === "other" ? "0.02 0.02" : "1"}
                  className="motion-safe:animate-[elDraw_420ms_ease-out_both]"
                  style={{ filter: `drop-shadow(0 0 4px ${tone}88)` }}
                />
              );
            })}
            {!lines.length && hub && <circle cx={hub.x + hub.w / 2} cy={hub.y + hub.h + 10} r={3} fill={faint} />}
          </svg>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sparks: three sparks to place on the parts of the event that helped. */
/* ------------------------------------------------------------------ */

export function SparkMap({ q, value, color, labelId, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [bump, setBump] = useState(false);
  const rects = useAnchors(box, value.join(","));
  const left = q.max - value.length;

  function pick(v: string) {
    const next = toggle(value, v, q.max);
    if (next) onChange(next);
    else {
      setBump(true);
      window.setTimeout(() => setBump(false), 420);
    }
  }

  const centers = value.map((v) => rects[v]).filter(Boolean).map((r) => ({ x: r.x + r.w - 18, y: r.y + 18 }));

  return (
    <div>
      <div className={`mb-4 flex items-center gap-3 ${bump ? "motion-safe:animate-[elShake_380ms_ease-in-out]" : ""}`} aria-live="polite">
        <span className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: q.max }, (_, i) => (
            <span key={i} className="transition-opacity duration-300" style={{ opacity: i < left ? 1 : 0.2 }}>
              <Glyph rows={FLAME} color={color} cell={3} />
            </span>
          ))}
        </span>
        <span className="text-[14px]" style={{ color: G.fine }}>
          {left > 0 ? `เหลือ ${left} ดวง` : "วางครบแล้ว แตะดวงที่วางเพื่อย้าย"}
        </span>
      </div>
      <div ref={box} role="group" aria-labelledby={labelId} className="relative grid grid-cols-2 gap-2 sm:grid-cols-4">
        {q.options.map((o) => {
          const on = value.includes(o.value);
          const order = value.indexOf(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              aria-disabled={!on && left === 0}
              data-anchor={o.value}
              onClick={() => pick(o.value)}
              className={`relative z-10 flex min-h-[76px] items-end rounded-xl p-3 text-left text-[15px] leading-snug transition-[background-color,box-shadow] duration-200 active:scale-[0.97] ${focusRing}`}
              style={{
                ...focusStyle(),
                backgroundColor: on ? "rgba(255,138,61,0.14)" : "rgba(243,239,230,0.04)",
                boxShadow: on ? `inset 0 0 0 2px ${color}, 0 0 22px ${color}33` : `inset 0 0 0 1px ${G.ruleSoft}`,
                color: G.text,
                fontWeight: on ? 600 : 400,
                backgroundImage: on ? undefined : `radial-gradient(${faint} 1px, transparent 1px)`,
                backgroundSize: on ? undefined : "10px 10px",
              }}
            >
              {on && (
                <span className="absolute right-2.5 top-2.5 motion-safe:animate-[elPop_360ms_cubic-bezier(.3,1.6,.5,1)]" aria-hidden="true">
                  <Glyph rows={FLAME} color={color} cell={3} />
                </span>
              )}
              {on && (
                <span className="absolute left-3 top-2.5 text-[11px]" style={{ ...monoStyle, color }} aria-hidden="true">
                  {order + 1}
                </span>
              )}
              {o.th}
            </button>
          );
        })}
        {/* The sparks joined into a constellation, in the order placed. */}
        {centers.length > 1 && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            <polyline points={centers.map((c) => `${c.x + 10},${c.y}`).join(" ")} fill="none" stroke={color} strokeWidth={1.5} strokeDasharray="2 5" opacity={0.8} />
          </svg>
        )}
      </div>
    </div>
  );
}
