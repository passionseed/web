"use client";

import { useState } from "react";
import type { Stroke } from "@/lib/next/types";
import { nickOf } from "@/lib/next/world/select";
import { SAMPLE_SKETCHES } from "@/lib/next/world/sketch-shapes";
import { useWorld } from "@/lib/next/world/store";
import { addStroke } from "./logic";
import { SampleButton } from "./SampleButton";
import { SketchPad } from "./SketchPad";
import { draftKey, isRecord, type StepProps } from "./step";
import { useStored } from "./useStored";
import styles from "./maker.module.css";

interface Drawing {
  two: { label: string; strokes: Stroke[] }[];
  sample: boolean;
}

const empty = (): Drawing => ({ two: [{ label: "", strokes: [] }, { label: "", strokes: [] }], sample: false });
const fits = (value: unknown) =>
  isRecord(value) && Array.isArray(value.two) && value.two.length === 2 &&
  value.two.every((item) => isRecord(item) && typeof item.label === "string" && Array.isArray(item.strokes));

/** Two ideas, so the owner has something to cross out. */
export function SketchStep({ project, problem, finish }: StepProps) {
  const { world } = useWorld();
  const [drawing, setDrawing, drop] = useStored<Drawing>(draftKey("sketch", project), empty, fits);
  const [at, setAt] = useState(0);
  const sketch = drawing.two[at];

  const change = (part: (last: Drawing["two"][number]) => Partial<Drawing["two"][number]>) =>
    setDrawing((last) => {
      const two = last.two.map((item, index) => (index === at ? { ...item, ...part(item) } : item));
      // Wiping both papers also wipes away the sample.
      return { two, sample: last.sample && two.some((item) => item.strokes.length > 0) };
    });
  const ready = drawing.two.every((item) => item.strokes.length && item.label.trim());
  const send = () => {
    if (finish("shareSketches", { projectId: project.id, two: drawing.two, sample: drawing.sample || undefined }, `ส่งสองแบบให้${nickOf(world, problem.ownerId)}แล้ว`, "town")) drop();
  };

  return (
    <div className={styles.step}>
      <div className={styles.pair} role="group" aria-label="สลับแบบ">
        {drawing.two.map((item, index) => (
          <button key={index} type="button" className={`nx-choice ${styles.tab}`} aria-pressed={at === index} onClick={() => setAt(index)}>
            {item.label.trim() || `แบบที่ ${index + 1}`}
          </button>
        ))}
      </div>
      <div key={at} className="nx-rise">
        <SketchPad strokes={sketch.strokes} label={`วาดแบบที่ ${at + 1}`} onStroke={(stroke) => change((last) => ({ strokes: addStroke(last.strokes, stroke) }))} />
      </div>
      <div className={styles.pair}>
        <button type="button" className="nx-btn nx-btn--quiet" disabled={!sketch.strokes.length} onClick={() => change((last) => ({ strokes: last.strokes.slice(0, -1) }))}>
          ลบเส้นล่าสุด
        </button>
        <button type="button" className="nx-btn nx-btn--quiet" disabled={!sketch.strokes.length} onClick={() => change(() => ({ strokes: [] }))}>
          ลบทั้งหมด
        </button>
      </div>
      <input className="nx-input" value={sketch.label} maxLength={40} aria-label={`ชื่อแบบที่ ${at + 1}`} placeholder="เรียกแบบนี้ว่าอะไร" onChange={(event) => change(() => ({ label: event.target.value }))} />
      <SampleButton onClick={() => setDrawing({ two: SAMPLE_SKETCHES.map((item) => ({ ...item })), sample: true })} />
      <div className={styles.foot}>
        {ready || at === 1 ? (
          <button type="button" className="nx-btn nx-btn--wide" disabled={!ready} onClick={send}>
            ส่งให้{nickOf(world, problem.ownerId)}เลือก
          </button>
        ) : (
          <button type="button" className="nx-btn nx-btn--wide" disabled={!sketch.strokes.length} onClick={() => setAt(1)}>
            วาดแบบที่สอง
          </button>
        )}
      </div>
    </div>
  );
}
