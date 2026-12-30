"use client";

import { useState } from "react";

import { RECORD } from "@/lib/next/proof/copy";
import { useWorld } from "@/lib/next/world/store";

import css from "./proof.module.css";

/** A maker's own view on something they did. It sits beside the line, never counts as proof. */
export function IfAgain({ evidenceId }: { evidenceId: string }) {
  const { act } = useWorld();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const save = () => {
    const result = act("addReflection", { evidenceId, text });
    if (!result.ok) return setProblem(result.why);
    setOpen(false);
    setText("");
    setProblem(null);
  };
  return (
    <div>
      {!open && (
        <button type="button" className={css.link} onClick={() => setOpen(true)}>
          {RECORD.addAgain}
        </button>
      )}
      <div className={css.fold} data-open={open}>
        <div>
          <label className="sr-only" htmlFor={`again-${evidenceId}`}>
            {RECORD.addAgain}
          </label>
          <textarea
            id={`again-${evidenceId}`}
            className={css.field}
            maxLength={200}
            value={text}
            placeholder={RECORD.addAgain}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex gap-6">
            <button type="button" className={css.link} onClick={save}>
              {RECORD.save}
            </button>
            <button type="button" className={css.link} onClick={() => setOpen(false)}>
              {RECORD.cancel}
            </button>
          </div>
          {problem && (
            <p className={css.soft} role="alert">
              {problem}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
