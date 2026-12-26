"use client";

import { useState } from "react";
import { nickOf } from "@/lib/next/world/select";
import { makerGuide } from "@/lib/next/problems/guide";
import { sampleSketches } from "@/lib/next/world/sketch-shapes";
import { useWorld } from "@/lib/next/world/store";
import { addStroke, nameOf, stillToDraw } from "./logic";
import { SampleButton } from "./SampleButton";
import { SketchPad } from "./SketchPad";
import { draftKey, isRecord, type StepProps } from "./step";
import { useStored } from "./useStored";
import styles from "./maker.module.css";

type Drawn = ReturnType<typeof sampleSketches>[number];
interface Drawing {
  two: Drawn[];
  sample: boolean;
}

const FORMS = [["screen", "บนจอ"], ["paper", "บนกระดาษ"]] as const;
// One of each to start with: the same idea twice isn't really two ideas.
const empty = (): Drawing => ({ two: [{ label: "", strokes: [], form: "screen" }, { label: "", strokes: [], form: "paper" }], sample: false });
const fits = (value: unknown) =>
  isRecord(value) && Array.isArray(value.two) && value.two.length === 2 &&
  value.two.every((item) => isRecord(item) && typeof item.label === "string" && Array.isArray(item.strokes) && typeof item.form === "string");

/** Two ideas, so the owner has something to cross out. */
export function SketchStep({ project, problem, finish }: StepProps) {
  const { world } = useWorld();
  const [drawing, setDrawing, drop] = useStored<Drawing>(draftKey("sketches", project), empty, fits);
  const [at, setAt] = useState(0);
  const sketch = drawing.two[at];
  const owner = nickOf(world, problem.ownerId);

  const change = (part: (last: Drawn) => Partial<Drawn>) =>
    setDrawing((last) => {
      const two = last.two.map((item, index) => (index === at ? { ...item, ...part(item) } : item));
      // Wiping both papers also wipes away the sample.
      return { two, sample: last.sample && two.some((item) => item.strokes.length > 0) };
    });
  const missing = stillToDraw(drawing.two);
  const toSecond = at === 0 && !drawing.two[1].strokes.length;
  const send = () => {
    const two = drawing.two.map((item, index) => ({ ...item, label: nameOf(item.label, index) }));
    if (finish("shareSketches", { projectId: project.id, two, sample: drawing.sample || undefined }, `ส่งสองแบบให้${owner}แล้ว`, "town")) drop();
  };

  return (
    <div className={styles.drawStep}>
      {/* The chosen tab is its own name field, so naming is right on top of the drawing and never a hurdle. */}
      <div className={styles.pair} role="group" aria-label="สลับแบบ">
        {drawing.two.map((item, index) =>
          at === index ? (
            <input key={index} className={styles.name} value={item.label} maxLength={40} aria-label={`ชื่อแบบที่ ${index + 1}`} placeholder={`แบบที่ ${index + 1}`} onChange={(event) => change(() => ({ label: event.target.value }))} />
          ) : (
            <button key={index} type="button" className={`nx-choice ${styles.tab}`} onClick={() => setAt(index)}>
              {nameOf(item.label, index)}
            </button>
          )
        )}
      </div>
      <div key={at} className={`${styles.padWrap} nx-rise`}>
        <SketchPad strokes={sketch.strokes} label={`วาดแบบที่ ${at + 1}`} onStroke={(stroke) => change((last) => ({ strokes: addStroke(last.strokes, stroke) }))} />
      </div>
      <div className={styles.tools}>
        {FORMS.map(([form, words]) => (
          <button key={form} type="button" className={`nx-choice ${styles.tab}`} aria-pressed={sketch.form === form} onClick={() => change(() => ({ form }))}>
            {words}
          </button>
        ))}
        <button type="button" className="nx-btn nx-btn--quiet" disabled={!sketch.strokes.length} onClick={() => change((last) => ({ strokes: last.strokes.slice(0, -1) }))}>
          ย้อน
        </button>
        <button type="button" className="nx-btn nx-btn--quiet" disabled={!sketch.strokes.length} onClick={() => change(() => ({ strokes: [] }))}>
          ล้าง
        </button>
      </div>
      <div className={styles.foot}>
        {toSecond ? (
          <>
            {!sketch.strokes.length && <p className={styles.missing}>วาดแบบที่ 1 ก่อน</p>}
            <button type="button" className="nx-btn nx-btn--wide" disabled={!sketch.strokes.length} onClick={() => setAt(1)}>
              วาดแบบที่สอง
            </button>
          </>
        ) : (
          <>
            {missing && <p className={styles.missing}>{missing}</p>}
            <button type="button" className="nx-btn nx-btn--wide" disabled={Boolean(missing)} onClick={send}>
              ส่งให้{owner}เลือก
            </button>
          </>
        )}
      </div>
      <SampleButton onClick={() => setDrawing({ two: sampleSketches(makerGuide(problem)), sample: true })} />
    </div>
  );
}
