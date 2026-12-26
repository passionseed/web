import type { Sketch, Stroke } from "@/lib/next/types";
import { FRAME, strokePath } from "./logic";
import styles from "./maker.module.css";

/** The pen lines, for both the finished paper and the one being drawn on. */
export function Ink({ strokes }: { strokes: Stroke[] }) {
  return (
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      {strokes.map((stroke, index) => (
        <path key={index} d={strokePath(stroke.points)} strokeWidth={stroke.width} />
      ))}
    </g>
  );
}

/** A drawing on cream paper. Read only. */
export function SketchPaper({ sketch }: { sketch: Pick<Sketch, "label" | "strokes"> }) {
  return (
    <svg className={`nx-paper ${styles.sheet}`} viewBox={`0 0 ${FRAME.width} ${FRAME.height}`} role="img" aria-label={sketch.label || "แบบที่วาด"}>
      <Ink strokes={sketch.strokes} />
    </svg>
  );
}
