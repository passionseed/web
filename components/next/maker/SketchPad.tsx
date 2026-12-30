"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { Stroke } from "@/lib/next/types";
import { addPoint, FRAME, MAX_STROKES, toFrame } from "./logic";
import { Ink } from "./SketchPaper";
import styles from "./maker.module.css";

const PEN = 4;

/** Paper you draw on with a finger. A line is kept when the finger lifts. */
export function SketchPad({ strokes, label, onStroke }: { strokes: Stroke[]; label: string; onStroke: (stroke: Stroke) => void }) {
  const [line, setLine] = useState<number[]>([]);
  // Refs, because several pointer events can arrive before the next render.
  const points = useRef<number[]>([]);
  const finger = useRef<number | null>(null);

  const extend = (event: PointerEvent<SVGSVGElement>) => {
    const [x, y] = toFrame(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
    points.current = addPoint(points.current, x, y);
    setLine(points.current);
  };
  const down = (event: PointerEvent<SVGSVGElement>) => {
    if (finger.current !== null || strokes.length >= MAX_STROKES) return;
    finger.current = event.pointerId;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    points.current = [];
    extend(event);
  };
  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerId === finger.current) extend(event);
  };
  const up = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerId !== finger.current) return;
    finger.current = null;
    if (points.current.length) onStroke({ width: PEN, points: points.current });
    points.current = [];
    setLine([]);
  };

  return (
    <svg
      className={`nx-paper ${styles.sheet} ${styles.pad}`}
      viewBox={`0 0 ${FRAME.width} ${FRAME.height}`}
      role="img"
      aria-label={label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <Ink strokes={line.length ? [...strokes, { width: PEN, points: line }] : strokes} />
    </svg>
  );
}
