"use client";

import { useEffect, useRef, useState } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { Criterion } from "@/lib/hackathon/elemental/guidebook";
import { ANCHOR_LEVELS, anchorWeights } from "@/lib/hackathon/elemental/judge-desk";

import { RULE } from "../kit-ui";
import { FOCUS, fine, soft } from "./ui";

const CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const WEIGHT_OPACITY = { full: 1, half: 0.8, none: 0.45 } as const;
/** Nothing picked or pointed at yet: all three read evenly. */
const REST_OPACITY = 0.9;

/** What a chosen score means in the rubric's own words. */
function meaning(criterion: Criterion, value: number | undefined): string {
  if (value === undefined) return "ยังไม่ได้ให้คะแนน";
  if (value === 1) return criterion.rubric[0];
  if (value === 5) return criterion.rubric[1];
  if (value === 10) return criterion.rubric[2];
  return value < 5 ? "อยู่ระหว่าง 1 กับ 5" : "อยู่ระหว่าง 5 กับ 10";
}

/**
 * One criterion. Open: the 1 to 10 scale with the rubric's words for 1, 5 and 10
 * right under it, lit for the score you point at or picked. Closed: one line
 * with the score and what it means, so all four can be checked at a glance.
 */
export function CriterionBlock({
  index,
  criterion,
  value,
  open,
  accent,
  disabled,
  onOpen,
  onScore,
}: {
  index: number;
  criterion: Criterion;
  value: number | undefined;
  open: boolean;
  accent: string;
  disabled: boolean;
  onOpen: () => void;
  onScore: (value: number) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const lit = anchorWeights(hover ?? value);
  const resting = hover === null && value === undefined;
  const headingId = `criterion-${index}`;

  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);

  const heading = (
    <span className="flex items-baseline gap-3">
      <span style={{ fontFamily: EL_FONT.mono, fontSize: 13, ...fine }}>{index + 1}/4</span>
      <span id={headingId} className="text-[19px]" style={{ fontWeight: 500 }}>
        {criterion.name}
      </span>
      <span style={{ fontFamily: EL_FONT.mono, fontSize: 13, ...fine }}>{criterion.points} คะแนน</span>
    </span>
  );

  if (!open) {
    return (
      <div ref={ref} style={{ borderTop: RULE }}>
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={false}
          aria-label={`${criterion.name}: ${value ?? "ยังไม่ได้ให้"} คะแนน กดเพื่อแก้`}
          className={`flex min-h-[60px] w-full items-center justify-between gap-4 py-3 text-left ${FOCUS}`}
        >
          <span className="min-w-0">
            {heading}
            <span className="mt-1 block truncate text-[15px]" style={soft}>
              {meaning(criterion, value)}
            </span>
          </span>
          <span
            className="flex h-11 w-11 flex-none items-center justify-center text-[20px]"
            style={{
              fontFamily: EL_FONT.mono,
              border: value === undefined ? `1px dashed ${EL.creamSoft}` : `2px solid ${accent}`,
              color: value === undefined ? EL.creamSoft : EL.cream,
            }}
            aria-hidden="true"
          >
            {value ?? "–"}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div ref={ref} className="py-5" style={{ borderTop: RULE }}>
      {heading}
      <p className="mt-1 text-[15px] leading-[1.55]" style={soft}>
        {criterion.what}
      </p>

      <div onMouseLeave={() => setHover(null)}>
      <div role="radiogroup" aria-labelledby={headingId} className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-10">
        {CHOICES.map((n) => {
          const on = value === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => onScore(n)}
              onMouseEnter={() => setHover(n)}
              onFocus={() => setHover(n)}
              onBlur={() => setHover(null)}
              className={`h-12 text-[20px] transition-colors duration-100 disabled:opacity-60 ${FOCUS}`}
              style={{
                fontFamily: EL_FONT.mono,
                border: on ? `2px solid ${accent}` : RULE,
                backgroundColor: on ? accent : hover === n ? "rgba(243,239,230,0.10)" : "transparent",
                color: on ? EL.char : EL.cream,
              }}
            >
              {n}
            </button>
          );
        })}
      </div>

      <ul className="mt-4 space-y-2">
        {ANCHOR_LEVELS.map((level, i) => {
          const weight = lit[level];
          return (
            <li key={level}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onScore(level)}
                onMouseEnter={() => setHover(level)}
                className={`flex w-full gap-3 px-3 py-2 text-left text-[15px] leading-[1.5] transition-opacity duration-100 ${FOCUS}`}
                style={{
                  opacity: resting ? REST_OPACITY : WEIGHT_OPACITY[weight],
                  borderLeft: `3px solid ${weight === "none" ? "transparent" : accent}`,
                  backgroundColor: weight === "full" ? "rgba(243,239,230,0.07)" : "transparent",
                  color: EL.cream,
                  fontWeight: 300,
                }}
              >
                <span className="w-6 flex-none" style={{ fontFamily: EL_FONT.mono }}>
                  {level}
                </span>
                <span>{criterion.rubric[i]}</span>
              </button>
            </li>
          );
        })}
      </ul>
      </div>
    </div>
  );
}
