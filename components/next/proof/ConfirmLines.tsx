"use client";

import { useEffect, useRef, useState } from "react";

import { namesFor, projectRecordOf, type Line } from "@/lib/next/proof";
import { CONFIRM, SAMPLE_LINE, shortDay } from "@/lib/next/proof/copy";
import type { World } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { cn } from "@/lib/utils";

import { TrustMark } from "./Marks";
import { How, What } from "./Thread";
import css from "./proof.module.css";

/** What the team wrote that its partner hasn't answered yet. Tries and choices are the partner's own, so never asked. */
export function linesToConfirm(world: World, projectId: string): Line[] {
  const lines = projectRecordOf(world, projectId)?.lines ?? [];
  return lines.filter((l) => l.kind !== "try" && l.kind !== "sketch" && l.trust !== "confirmed" && !l.partnerSaid);
}

/**
 * For the partner: did this happen? One line at a time, one tap each. A yes writes
 * over the pencil in pen. Shows nothing when there is nothing to ask.
 */
export function ConfirmLines({ projectId }: { projectId: string }) {
  const { world, me, act } = useWorld();
  const [landing, setLanding] = useState<string | null>(null);
  const [saysNo, setSaysNo] = useState(false);
  const [words, setWords] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!landing) return;
    const timer = setTimeout(() => setLanding(null), 2200);
    return () => clearTimeout(timer);
  }, [landing]);
  useEffect(() => {
    if (saysNo) field.current?.focus();
  }, [saysNo]);

  const record = projectRecordOf(world, projectId);
  if (!record || me?.id !== record.partnerId) return null;
  const waiting = linesToConfirm(world, projectId);
  const line = record.lines.find((l) => l.id === landing) ?? waiting[0];

  if (!line) {
    return answered ? (
      <p className={cn(css.paper, css.slip, css.enter)} role="status">
        {CONFIRM.done}
      </p>
    ) : null;
  }

  const inPen = Boolean(landing) && line.trust === "confirmed";
  const answer = (agrees: boolean, text?: string) => {
    const result = act("confirmEvidence", { evidenceId: line.id, agrees, words: text?.trim() || undefined });
    if (!result.ok) return setProblem(result.why);
    setProblem(null);
    setSaysNo(false);
    setWords("");
    setAnswered(true);
    if (agrees) setLanding(line.id);
  };

  return (
    <section className={cn(css.paper, css.slip)} aria-live="polite">
      <h2 className={css.h3}>{CONFIRM.title}</h2>
      <p className={css.soft}>{CONFIRM.why(record.team.name)}</p>
      <div key={line.id} className={cn(css.row, css.enter, "mt-4 !pb-0")}>
        <TrustMark trust={line.trust} className={cn(css.mark, inPen && css.markIn)} />
        <div>
          <What line={line} fresh={inPen} />
          <How parts={[shortDay(line.at), line.sample ? SAMPLE_LINE : namesFor(world, me?.id ?? "", line.by)]} />
        </div>
      </div>
      {landing && <p className={cn(css.how, css.after, "min-h-[60px] pl-9 pt-3")}>{CONFIRM.thanks}</p>}
      {!landing && saysNo && (
        <div className="mt-4">
          <label className={css.h3} htmlFor={`no-${line.id}`}>
            {CONFIRM.noAsk}
          </label>
          <textarea
            ref={field}
            id={`no-${line.id}`}
            className={css.field}
            maxLength={140}
            value={words}
            onChange={(e) => setWords(e.target.value)}
            placeholder={CONFIRM.noSkip}
          />
          <div className={css.answers}>
            <button type="button" className={css.answer} data-quiet="true" onClick={() => setSaysNo(false)}>
              {CONFIRM.back}
            </button>
            <button type="button" className={css.answer} onClick={() => answer(false, words)}>
              {CONFIRM.noSend}
            </button>
          </div>
        </div>
      )}
      {!landing && !saysNo && (
        <div className={css.answers}>
          <button type="button" className={css.answer} data-quiet="true" onClick={() => setSaysNo(true)}>
            {CONFIRM.no}
          </button>
          <button type="button" className={css.answer} onClick={() => answer(true)}>
            {CONFIRM.yes}
          </button>
        </div>
      )}
      {problem && (
        <p className={css.how} role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}
