"use client";

import { Check } from "lucide-react";

import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { isRequired, type Question } from "@/lib/hackathon/elemental/feedback";

type Value = number | string | string[] | undefined;

const cell = "transition-[background-color,box-shadow,color,transform] duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

/** One question as a card: its number, the question, and the input for its kind. */
export function QuestionField({
  q,
  n,
  value,
  error,
  color,
  onChange,
}: {
  q: Question;
  n: number;
  value: Value;
  error?: string | null;
  color: string;
  onChange: (value: Value) => void;
}) {
  const labelId = `q-${q.id}`;
  return (
    <fieldset
      id={`field-${q.id}`}
      className="scroll-mt-40 rounded-2xl p-4 sm:p-5"
      style={{ backgroundColor: "rgba(243,239,230,0.04)", boxShadow: `inset 0 0 0 1px ${error ? G.error : G.ruleSoft}` }}
      aria-describedby={error ? `${labelId}-error` : undefined}
    >
      <legend className="sr-only">{q.th}</legend>
      <div className="flex items-baseline gap-3" aria-hidden="true">
        <span className="shrink-0 text-[12px] tabular-nums" style={{ fontFamily: "var(--font-space-mono), monospace", color }}>
          {String(n).padStart(2, "0")}
        </span>
        <p id={labelId} className="text-[18px] leading-snug" style={{ color: G.text }}>
          {q.th}
          {!isRequired(q) && (
            <span className="ml-2 text-[13px]" style={{ color: G.fine }}>
              (ไม่บังคับ)
            </span>
          )}
        </p>
      </div>
      <div className="mt-4">
        {q.kind === "scale" && <Scale q={q} value={typeof value === "number" ? value : undefined} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "choice" && <Choice q={q} value={typeof value === "string" ? value : undefined} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "multi" && <Multi q={q} value={Array.isArray(value) ? value : []} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "text" && <Text q={q} value={typeof value === "string" ? value : ""} labelId={labelId} onChange={onChange} />}
      </div>
      {error && (
        <p id={`${labelId}-error`} className="mt-3 text-[14px]" style={{ color: G.error }} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Scale({ q, value, color, labelId, onChange }: { q: Extract<Question, { kind: "scale" }>; value?: number; color: string; labelId: string; onChange: (v: number) => void }) {
  const points = Array.from({ length: q.max - q.min + 1 }, (_, i) => q.min + i);
  const wide = points.length > 6;
  return (
    <div>
      <div role="radiogroup" aria-labelledby={labelId} className={`grid gap-1.5 ${wide ? "grid-cols-6 sm:grid-cols-11" : "grid-cols-5"}`}>
        {points.map((p) => {
          const on = value === p;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${p}${p === q.min ? ` ${q.lowTh}` : p === q.max ? ` ${q.highTh}` : ""}`}
              onClick={() => onChange(p)}
              className={`h-12 rounded-xl text-[17px] tabular-nums ${cell}`}
              style={{
                backgroundColor: on ? color : "rgba(243,239,230,0.06)",
                color: on ? G.bg : G.text,
                fontWeight: on ? 700 : 500,
                outlineColor: G.focus,
              }}
            >
              {p}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between gap-4 text-[13px]" style={{ color: G.fine }} aria-hidden="true">
        <span>
          {q.min} {q.lowTh}
        </span>
        <span className="text-right">
          {q.max} {q.highTh}
        </span>
      </div>
    </div>
  );
}

function Choice({ q, value, color, labelId, onChange }: { q: Extract<Question, { kind: "choice" }>; value?: string; color: string; labelId: string; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-labelledby={labelId} className="grid gap-2">
      {q.options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex min-h-[52px] items-center gap-3 rounded-xl px-4 py-3 text-left text-[16px] leading-snug ${cell}`}
            style={{
              backgroundColor: on ? "rgba(243,239,230,0.1)" : "rgba(243,239,230,0.04)",
              boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? color : G.ruleSoft}`,
              color: G.text,
              outlineColor: G.focus,
            }}
          >
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
              style={{ boxShadow: `inset 0 0 0 ${on ? 6 : 1.5}px ${on ? color : G.outline}` }}
              aria-hidden="true"
            />
            {o.th}
          </button>
        );
      })}
    </div>
  );
}

function Multi({ q, value, color, labelId, onChange }: { q: Extract<Question, { kind: "multi" }>; value: string[]; color: string; labelId: string; onChange: (v: string[]) => void }) {
  const full = value.length >= q.max;
  return (
    <div>
      <p className="-mt-1 mb-3 text-[14px]" style={{ color: G.fine }} aria-live="polite">
        {full ? `เลือกครบ ${q.max} ข้อแล้ว แตะข้อที่เลือกเพื่อเปลี่ยน` : `${q.hint} · เลือกแล้ว ${value.length}`}
      </p>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {q.options.map((o) => {
          const on = value.includes(o.value);
          const blocked = !on && full;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              aria-disabled={blocked}
              onClick={() => {
                if (on) onChange(value.filter((v) => v !== o.value));
                else if (!blocked) onChange([...value, o.value]);
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-left text-[15px] leading-snug ${cell}`}
              style={{
                backgroundColor: on ? color : "rgba(243,239,230,0.05)",
                color: on ? G.bg : blocked ? G.fine : G.text,
                boxShadow: on ? "none" : `inset 0 0 0 1px ${G.ruleSoft}`,
                fontWeight: on ? 600 : 400,
                outlineColor: G.focus,
              }}
            >
              {on && <Check className="h-4 w-4 shrink-0" aria-hidden="true" strokeWidth={2.5} />}
              {o.th}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Text({ q, value, labelId, onChange }: { q: Extract<Question, { kind: "text" }>; value: string; labelId: string; onChange: (v: string) => void }) {
  const left = q.max - [...value].length;
  return (
    <div>
      <textarea
        aria-labelledby={labelId}
        aria-describedby={`${labelId}-hint`}
        value={value}
        maxLength={q.max}
        rows={3}
        onChange={(e) => onChange(e.target.value)}
        className="block w-full resize-y rounded-xl px-4 py-3 text-[16px] leading-relaxed outline-none focus-visible:ring-2"
        style={{ backgroundColor: G.inputFill, color: G.text, boxShadow: `inset 0 0 0 1px ${G.inputBorder}`, ["--tw-ring-color" as string]: G.focus }}
      />
      <p id={`${labelId}-hint`} className="mt-2 flex justify-between gap-3 text-[13px]" style={{ color: G.fine }}>
        <span>{q.hint}</span>
        {left < 100 && <span className="tabular-nums">เหลือ {left}</span>}
      </p>
    </div>
  );
}
