"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

import { setOnsiteRubricAction } from "@/app/hackathon/elemental/team-notes/[teamId]/actions";
import { EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import {
  RUBRIC_DEFAULT,
  RUBRIC_MAX,
  RUBRIC_MIN,
  RUBRIC_OUT_OF,
  RUBRIC_STEP,
  rubricCriteria,
  rubricTotal,
  type Rubric,
  type RubricField,
} from "@/lib/hackathon/elemental/onsite-rubric";

const COPY = {
  heading: "ให้คะแนนแบบเดียวกับกรรมการ",
  lead: "เกณฑ์เดียวกับวันตัดสินในคู่มือน้อง ให้จากที่เห็นวันนี้ การนำเสนอ 10 คะแนนให้ตอน Demo Day",
  points: (n: number) => `${n} คะแนน`,
  anchors: "ดูเกณฑ์",
  anchorAt: ["1", "3", "5"],
  total: "ถ้าตัดสินวันนี้ ทีมนี้ได้ประมาณ",
  save: "บันทึกคะแนน",
  saving: "กำลังบันทึก",
  saved: "บันทึกแล้ว ปรับใหม่ได้ ค่าใหม่แทนค่าเดิม",
  unsaved: "ยังไม่ได้บันทึก",
} as const;

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-4 flex min-h-[48px] w-full items-center justify-center px-4 text-[17px] disabled:opacity-60"
      style={{ background: G.action, color: G.actionInk, fontWeight: 500 }}
    >
      {pending ? COPY.saving : COPY.save}
    </button>
  );
}

/**
 * Three smooth sliders (1.0 to 5.0, 0.1 steps) on the final criteria, with
 * the live total out of 90. Posts to setOnsiteRubricAction; arrow keys move
 * 0.1, Page Up/Down a whole point (native range input).
 */
export function RubricSliders({ teamId, initial }: { teamId: string; initial: Rubric | null }) {
  const start: Rubric = initial ?? { works: RUBRIC_DEFAULT, evidence: RUBRIC_DEFAULT, problem: RUBRIC_DEFAULT };
  const [values, setValues] = useState<Rubric>(start);
  const dirty = !initial || (Object.keys(values) as RubricField[]).some((k) => values[k] !== initial[k]);

  return (
    <form action={setOnsiteRubricAction} className="mt-2">
      <input type="hidden" name="teamId" value={teamId} />
      <h3 className="text-[18px]" style={{ fontWeight: 500 }}>
        {COPY.heading}
      </h3>
      <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: G.fine }}>
        {COPY.lead}
      </p>
      {rubricCriteria().map(({ field, criterion }) => {
        const v = values[field];
        const id = `rubric-${field}`;
        return (
          <div key={field} className="mt-5">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={id} className="text-[17px]">
                {criterion.name}
              </label>
              <span className="text-[13px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
                {COPY.points(criterion.points)}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <input
                id={id}
                name={field}
                type="range"
                min={RUBRIC_MIN}
                max={RUBRIC_MAX}
                step={RUBRIC_STEP}
                value={v}
                onChange={(e) => setValues((cur) => ({ ...cur, [field]: Math.round(Number(e.target.value) * 10) / 10 }))}
                aria-valuetext={v.toFixed(1)}
                className="h-8 min-w-0 flex-1 cursor-pointer"
                style={{ accentColor: G.action }}
              />
              <output htmlFor={id} className="w-10 flex-none text-right text-[18px] tabular-nums" style={{ fontFamily: EL_FONT.mono, color: G.number }}>
                {v.toFixed(1)}
              </output>
            </div>
            <details className="mt-1">
              <summary className="cursor-pointer text-[14px]" style={{ color: G.fine }}>
                {COPY.anchors}
              </summary>
              <ul className="mt-2 space-y-1 text-[14px] leading-[1.45]" style={{ color: G.secondary }}>
                {criterion.rubric.map((line, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="w-4 flex-none" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
                      {COPY.anchorAt[i]}
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        );
      })}
      <div className="mt-5 flex items-baseline justify-between border-t pt-3" style={{ borderColor: G.rule }}>
        <span className="text-[15px]" style={{ color: G.secondary }}>
          {COPY.total}
        </span>
        <span>
          <span className="text-[30px] tabular-nums" style={{ fontFamily: EL_FONT.mono, color: G.number }}>
            {rubricTotal(values).toFixed(1)}
          </span>
          <span className="text-[14px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
            {" "}
            /{RUBRIC_OUT_OF}
          </span>
        </span>
      </div>
      <SaveButton />
      <p className="mt-2 text-[14px]" role="status" style={{ color: dirty ? G.fine : G.secondary }}>
        {dirty ? COPY.unsaved : COPY.saved}
      </p>
    </form>
  );
}
