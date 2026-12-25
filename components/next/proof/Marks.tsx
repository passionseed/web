import type { Trust } from "@/lib/next/proof";

import css from "./proof.module.css";

/** Hand-drawn strokes, stretched to any height. Pencil is thin and broken, pen is heavy and whole. */
const STROKES = [
  "M13 0 C 9 18, 17 34, 12.5 52 S 15.5 84, 13 100",
  "M13 0 C 17 22, 10 40, 14 60 S 11 86, 13 100",
  "M13 0 C 10.5 26, 16 44, 13.5 66 S 12 88, 13 100",
];

export function ThreadStroke({ trust, index }: { trust: Trust; index: number }) {
  const pen = trust === "confirmed";
  return (
    <svg className={css.stroke} viewBox="0 0 26 100" preserveAspectRatio="none" aria-hidden="true">
      <path
        d={STROKES[index % STROKES.length]}
        fill="none"
        stroke={pen ? "var(--pen)" : "var(--pencil)"}
        strokeWidth={pen ? 5 : trust === "shown" ? 2 : 1.4}
        strokeDasharray={trust === "said" ? "5 5" : undefined}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Pencil: an open ring. Something to look at: a ring with a dot. Pen: a filled blot with a tick. */
export function TrustMark({ trust, className }: { trust: Trust; className?: string }) {
  if (trust === "confirmed") {
    return (
      <svg viewBox="0 0 26 26" className={className ?? css.mark} aria-hidden="true">
        <path
          d="M13 2.4c6.4-.5 10.9 4.3 10.7 10.5.2 6.2-4.6 11-10.9 10.7C6.5 23.8 2.2 19 2.5 12.8 2.5 6.9 7 2.7 13 2.4Z"
          fill="var(--pen)"
        />
        <path
          d="M7.7 13.4c1.3 1.1 2.5 2.4 3.5 4 1.7-3.8 4-6.9 7.2-9.3"
          fill="none"
          stroke="var(--paper)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 26 26" className={className ?? css.mark} aria-hidden="true">
      <path
        d="M13.3 5.6c4.3-.1 7.2 3.1 7.1 7.3 0 4.3-3.2 7.5-7.5 7.4-4.3 0-7.3-3.2-7.2-7.5.1-4.2 3.3-7.3 8.3-7"
        fill="var(--paper)"
        stroke="var(--pencil)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {trust === "shown" && <circle cx="13.1" cy="13" r="2.7" fill="var(--pencil)" />}
    </svg>
  );
}

/** A circle drawn around a printed choice, the ends not quite meeting. */
export function HandCircle({ fresh }: { fresh?: boolean }) {
  return (
    <svg className={css.circle} viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M58 3.5C34 .5 6 6 3 21.5 1 35 26 42 52 41.5c25-.5 45-7 45-20.5C97 8 72 2 44 4.5"
        fill="none"
        stroke="var(--pen)"
        strokeWidth="2.4"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className={fresh ? css.draw : undefined}
      />
    </svg>
  );
}
