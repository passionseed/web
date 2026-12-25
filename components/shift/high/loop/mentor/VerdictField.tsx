import s from "@/components/shift/high/loop/loop.module.css";
import { type Block, FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import type { Verdict } from "@/lib/shift-high/foundation";
import { LINE_MAX } from "@/lib/shift-high/loop";

import c from "./mentor.module.css";

export type Draft = { kind: Verdict["kind"] | null; why: string };
export const NO_DRAFT: Draft = { kind: null, why: "" };

// DRAFT
const CHOICES: { kind: Draft["kind"]; label: string }[] = [
  { kind: null, label: "ยังไม่ตัดสิน" },
  { kind: "confirmed", label: FOUNDATION_COPY.confirmed },
  { kind: "questioned", label: FOUNDATION_COPY.questioned },
];

/** The mentor's view of one block: agree, or not sure and why. */
export function VerdictField({ block, draft, onChange }: { block: Block; draft: Draft; onChange: (draft: Draft) => void }) {
  return (
    <fieldset className={c.verdict}>
      <legend>{`พี่มองเรื่อง "${block.name}" ยังไง`}</legend>
      <div className={s.choices}>
        {CHOICES.map(({ kind, label }) => (
          <label key={label}>
            <input type="radio" name={`verdict-${block.id}`} checked={draft.kind === kind} onChange={() => onChange({ ...draft, kind })} />
            {label}
          </label>
        ))}
      </div>
      {draft.kind && (
        <label className={c.why}>
          <span className={s.soft}>{draft.kind === "questioned" ? "เพราะอะไร (ต้องเขียน)" : "เพราะอะไร (ไม่เขียนก็ได้)"}</span>
          <textarea
            rows={2}
            maxLength={LINE_MAX}
            aria-required={draft.kind === "questioned"}
            value={draft.why}
            onChange={(e) => onChange({ ...draft, why: e.target.value })}
          />
        </label>
      )}
    </fieldset>
  );
}
