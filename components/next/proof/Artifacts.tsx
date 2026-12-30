import type { Sketch } from "@/lib/next/types";
import type { Trust } from "@/lib/next/proof";
import { cn } from "@/lib/utils";

import css from "./proof.module.css";

const SHOWN_MARKS = 40;

/** A count as tally marks, drawn in the material of whoever backs it. Real numbers only. */
export function Tally({ count, trust, label }: { count: number; trust: Trust; label: string }) {
  if (count < 1) return null;
  const shown = Math.min(count, SHOWN_MARKS);
  const groups = Array.from({ length: Math.ceil(shown / 5) }, (_, i) => Math.min(5, shown - i * 5));
  const pen = trust === "confirmed";
  return (
    <span className={css.tally} role="img" aria-label={label}>
      {groups.map((n, g) => (
        <svg
          key={g}
          viewBox="0 0 34 24"
          className={css.tallyGroup}
          style={{ width: n === 5 ? 34 : 7 * n + 3 }}
          preserveAspectRatio="xMinYMid slice"
          aria-hidden="true"
        >
          <g fill="none" stroke={pen ? "var(--pen)" : "var(--pencil)"} strokeWidth={pen ? 2.6 : 1.5} strokeLinecap="round">
            {Array.from({ length: Math.min(n, 4) }, (_, i) => (
              <path key={i} d={`M${5 + i * 7} ${3 + ((i + g) % 2)} q ${(i + g) % 3 === 0 ? -1.4 : 1.2} 9 ${(i % 2) - 0.6} 17.5`} />
            ))}
            {n === 5 && <path d="M1.5 17.5 Q 16 13 32 5.5" />}
          </g>
        </svg>
      ))}
      {count > SHOWN_MARKS && <span className={css.how}>+{count - SHOWN_MARKS}</span>}
    </span>
  );
}

/** What the maker drew, line for line. The one the partner crossed out stays, faded, with why. */
export function SketchPair({ sketches, crossedId, why }: { sketches: Sketch[]; crossedId?: string; why?: string }) {
  if (!sketches.length) return null;
  return (
    <div className={css.sketches}>
      {sketches.map((sketch) => {
        const crossed = sketch.id === crossedId;
        return (
          <figure key={sketch.id} className={css.sketch}>
            <svg viewBox="0 0 300 220" role="img" aria-label={`ภาพร่าง: ${sketch.label}`}>
              <g className={cn(crossed && css.crossed)} fill="none" stroke="var(--pencil)" strokeLinecap="round" strokeLinejoin="round">
                {sketch.strokes.map((stroke, i) => (
                  <polyline key={i} points={stroke.points.join(" ")} strokeWidth={stroke.width} />
                ))}
              </g>
              {crossed && (
                <path
                  d="M22 24 Q 150 120 278 196 M276 22 Q 160 100 24 198"
                  fill="none"
                  stroke="var(--pen)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              )}
            </svg>
            <figcaption>
              {sketch.label}
              {crossed && why ? <span className={css.confirmed}> {why}</span> : null}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
