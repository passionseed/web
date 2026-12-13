"use client";

import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { QUESTIONS, isRequired, type Answers, type Question, type TextQuestion } from "@/lib/hackathon/elemental/feedback";

import { ForkChoice, HandsChoice, TrailChoice } from "./widgets/ChoiceGames";
import { ReasonMap, SparkMap } from "./widgets/MultiGames";
import { FriendsScale, OrbScale, StairsScale } from "./widgets/ScaleGames";
import { BottleText, SentenceText } from "./widgets/TextGames";

type Value = Answers[string] | undefined;

/** The reason map's own node is a second question drawn inside the map. */
const REASON_OTHER = QUESTIONS.find((q): q is TextQuestion => q.kind === "text" && q.widget === "mapNode");

/** The overall score's word, shown at the reason map's hub. */
function overallWord(answers: Answers): string | null {
  const q = QUESTIONS.find((x) => x.id === "overall");
  const v = answers.overall;
  if (!q || q.kind !== "scale" || typeof v !== "number") return null;
  return q.levelsTh?.[v - q.min] ?? null;
}

/**
 * One question: its number and words, then its game (see `widget` in
 * lib/hackathon/elemental/feedback.ts). The games are plain radios, sliders,
 * toggles and text fields underneath, for keyboards and screen readers.
 */
export function QuestionField({
  q,
  n,
  answers,
  error,
  color,
  onChange,
  onAnswer,
}: {
  q: Question;
  n: number;
  answers: Answers;
  error?: string | null;
  color: string;
  onChange: (value: Value) => void;
  /** Sets another question's answer (the reason map's own node). */
  onAnswer: (id: string, value: Value) => void;
}) {
  if (q.kind === "text" && q.widget === "mapNode") return null;
  const labelId = `q-${q.id}`;
  const value = answers[q.id];
  return (
    <section id={`field-${q.id}`} className="scroll-mt-40" aria-describedby={error ? `${labelId}-error` : undefined}>
      <div className="flex items-baseline gap-3">
        <span className="shrink-0 text-[12px] tabular-nums" style={{ fontFamily: "var(--font-space-mono), monospace", color }} aria-hidden="true">
          {String(n).padStart(2, "0")}
        </span>
        <h3 id={labelId} className="text-[19px] font-normal leading-snug" style={{ color: G.text }}>
          {q.th}
          {!isRequired(q) && (
            <span className="ml-2 text-[13px]" style={{ color: G.fine }}>
              (ไม่บังคับ)
            </span>
          )}
        </h3>
      </div>
      <div className="mt-5">
        {q.kind === "scale" && q.widget === "orb" && <OrbScale q={q} value={typeof value === "number" ? value : undefined} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "scale" && q.widget === "friends" && <FriendsScale q={q} value={typeof value === "number" ? value : undefined} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "scale" && q.widget === "stairs" && <StairsScale q={q} value={typeof value === "number" ? value : undefined} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "choice" && q.widget === "trail" && <TrailChoice q={q} value={typeof value === "string" ? value : undefined} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "choice" && q.widget === "fork" && <ForkChoice q={q} value={typeof value === "string" ? value : undefined} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "choice" && q.widget === "hands" && <HandsChoice q={q} value={typeof value === "string" ? value : undefined} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "multi" && q.widget === "reasonMap" && (
          <ReasonMap
            q={q}
            value={Array.isArray(value) ? value : []}
            color={color}
            labelId={labelId}
            onChange={onChange}
            center={overallWord(answers)}
            other={REASON_OTHER ? { q: REASON_OTHER, value: typeof answers[REASON_OTHER.id] === "string" ? (answers[REASON_OTHER.id] as string) : "" } : undefined}
            onOtherChange={REASON_OTHER ? (v) => onAnswer(REASON_OTHER.id, v) : undefined}
          />
        )}
        {q.kind === "multi" && q.widget === "sparks" && <SparkMap q={q} value={Array.isArray(value) ? value : []} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "text" && q.widget === "sentence" && <SentenceText q={q} value={typeof value === "string" ? value : ""} color={color} labelId={labelId} onChange={onChange} />}
        {q.kind === "text" && q.widget === "bottle" && <BottleText q={q} value={typeof value === "string" ? value : ""} color={color} labelId={labelId} onChange={onChange} />}
      </div>
      {error && (
        <p id={`${labelId}-error`} className="mt-3 text-[14px]" style={{ color: G.error }} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
