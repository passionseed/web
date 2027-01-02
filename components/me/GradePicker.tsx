"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { saveGrade } from "@/app/me/actions";
import { GRADE_COPY, GRADE_LABEL } from "@/lib/me/tcas-copy";
import { type Grade, GRADES } from "@/lib/tcas/year";

import s from "./me.module.css";

type Props = {
  grade: Grade | null;
  /** True once we know the year: the grades then sit behind "change". */
  answered: boolean;
  /** The demo page's cases. With these the grades are plain links and nothing is ever saved. */
  demoLinks?: Record<Grade, string>;
};

/** One tap for the grade. The server works out the rest of the page from it. */
export function GradePicker({ grade, answered, demoLinks }: Props) {
  const [open, setOpen] = useState(false);
  const [tapped, setTapped] = useState<Grade | null>(null);
  const [result, setResult] = useState<"saved" | "failed" | null>(null);
  const [saving, startSaving] = useTransition();
  const change = useRef<HTMLButtonElement>(null);
  const shown = open || !answered;

  const pick = (choice: Grade) => {
    if (saving) return;
    setTapped(choice);
    setResult(null);
    startSaving(async () => {
      const { ok } = await saveGrade(choice).catch(() => ({ ok: false }));
      setResult(ok ? "saved" : "failed");
      if (ok) setOpen(false);
    });
  };

  // The grades fold away after a save: keep the keyboard on the button that brings them back.
  useEffect(() => {
    if (result === "saved" && answered) change.current?.focus({ preventScroll: true });
  }, [result, answered]);

  const pressed = saving || result === "failed" ? tapped : grade;
  let status = "";
  if (saving) status = GRADE_COPY.saving;
  else if (result === "saved") status = GRADE_COPY.saved;

  return (
    <div>
      {answered && (
        <button ref={change} type="button" className={s.link} aria-expanded={open} aria-controls="me-grades" onClick={() => setOpen(!open)}>
          {grade ? `${GRADE_LABEL[grade]} · ${GRADE_COPY.change}` : GRADE_COPY.change}
        </button>
      )}
      <div id="me-grades" className={s.fold} data-open={shown} inert={!shown}>
        <div>
          <div className={s.grades} role="group" aria-label={GRADE_COPY.question} aria-busy={saving}>
            {GRADES.map((choice) =>
              demoLinks ? (
                <Link key={choice} className={s.grade} href={demoLinks[choice]} scroll={false} aria-current={choice === grade ? "true" : undefined}>
                  {GRADE_LABEL[choice]}
                </Link>
              ) : (
                <button key={choice} type="button" className={s.grade} aria-pressed={choice === pressed} onClick={() => pick(choice)}>
                  {GRADE_LABEL[choice]}
                </button>
              ),
            )}
          </div>
          {result === "failed" && tapped && (
            <div className={s.failed} role="alert">
              <p>{GRADE_COPY.failed}</p>
              <button type="button" className={s.quietButton} onClick={() => pick(tapped)}>
                {GRADE_COPY.retry}
              </button>
            </div>
          )}
        </div>
      </div>
      <p className="sr-only" role="status">
        {status}
      </p>
    </div>
  );
}
