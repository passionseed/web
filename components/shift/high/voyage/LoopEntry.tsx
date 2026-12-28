import { Fold } from "@/components/shift/high/loop/Fold";
import { BEFORE, LOG_LINES, planetOf, PROMPTS, PROMPTS_COPY } from "@/lib/content/shift-high/voyage";
import { skillOf } from "@/lib/content/shift-high/voyage-skills";
import type { Before, Loop } from "@/lib/shift-high/voyage";

import { Planet } from "./Planet";
import v from "./voyage.module.css";

/** One loop as the log keeps it: we guessed, they did, so now we think. The same for the team and its mentor. */
export function LoopLines({ loop }: { loop: Loop }) {
  const lines = [
    { label: LOG_LINES.guess, text: loop.guess },
    ...(loop.landing
      ? [
          { label: LOG_LINES.did[loop.way], text: loop.landing.did },
          { label: LOG_LINES.think, text: loop.landing.think },
        ]
      : []),
  ];
  return <Lines lines={lines} />;
}

function Lines({ lines }: { lines: { label: string; text: string }[] }) {
  return (
    <dl className={v.lines}>
      {lines.map(({ label, text }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What the team learned before it came to us, above loop 1. */
export function BeforeEntry({ before }: { before: Before }) {
  return (
    <>
      <h2>{BEFORE.title}</h2>
      <Lines lines={[{ label: before.role, text: before.did }, { label: LOG_LINES.think, text: before.think }]} />
    </>
  );
}

/** The planets a loop used, as pictures with their names for a screen reader. */
export function PlanetRow({ planets }: { planets: readonly number[] }) {
  return (
    <span className={v.planetRow} role="img" aria-label={planets.map((n) => planetOf(n).name).join(" ")}>
      {planets.map((n) => (
        <Planet key={n} n={n} size={26} />
      ))}
    </span>
  );
}

export function Replies({ loop }: { loop: Loop }) {
  return loop.replies.map(({ mentor, text, level }, i) => (
    <div key={i} className={v.reply}>
      <small>{mentor}</small>
      {text && <p>{text}</p>}
      {level && (
        <p>
          <b>{`${level.who.join(" ")} ได้เลเวล ${level.level} ${skillOf(level.skill).name}`}</b>
          {level.saw}
        </p>
      )}
    </div>
  ));
}

/** The four questions with what to be careful about. Something to think with, never a checklist. */
export function PromptsFold() {
  return (
    <Fold label={PROMPTS_COPY.title} hint={PROMPTS_COPY.hint}>
      <ul className={v.prompts}>
        {PROMPTS.map(({ ask, more, careful }) => (
          <li key={ask}>
            {[ask, more].filter(Boolean).join(" ")}
            <small>{careful}</small>
          </li>
        ))}
      </ul>
    </Fold>
  );
}

/** A line on the last look that can no longer change: the guess, once the team has met the person. */
export function FixedRow({ label, text }: { label: string; text: string }) {
  return (
    <li className={v.fixed}>
      <small>{label}</small>
      {text}
    </li>
  );
}
