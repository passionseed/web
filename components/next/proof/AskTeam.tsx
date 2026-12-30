"use client";

import { useState } from "react";

import { PEOPLE } from "@/lib/next/proof/copy";
import { useWorld } from "@/lib/next/world/store";

import css from "./proof.module.css";

/** A visitor's question goes to our team. There is no way to write to a maker. */
export function AskTeam({ makerId, nick }: { makerId: string; nick: string }) {
  const { world, me, act } = useWorld();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const asked = world.inquiries.some((q) => q.visitorId === me?.id && q.makerId === makerId);
  if (asked) return <p className={css.soft}>{PEOPLE.sent}</p>;
  const send = () => {
    const result = act("askTeamAbout", { makerId, question: text });
    if (!result.ok) return setProblem(result.why);
    setProblem(null);
    setOpen(false);
  };
  return (
    <div>
      <button type="button" className={css.link} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {PEOPLE.ask(nick)}
      </button>
      <div className={css.fold} data-open={open}>
        <div>
          <p className={css.soft}>{PEOPLE.askWhy(nick)}</p>
          <label className="sr-only" htmlFor={`ask-${makerId}`}>
            {PEOPLE.askHint}
          </label>
          <textarea
            id={`ask-${makerId}`}
            className={css.field}
            maxLength={200}
            placeholder={PEOPLE.askHint}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="button" className={css.link} onClick={send}>
            {PEOPLE.send}
          </button>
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
