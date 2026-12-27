import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { LOG_LINES, planetOf } from "@/lib/content/shift-high/voyage";
import type { Loop } from "@/lib/shift-high/voyage";

import v from "./voyage.module.css";

/** One loop as the log keeps it: we guessed, they did, we changed. The same for the team and its mentor. */
export function LoopLines({ loop }: { loop: Loop }) {
  const lines = [
    { label: LOG_LINES.guess, text: loop.guess },
    ...(loop.landing
      ? [
          { label: LOG_LINES.did, text: loop.landing.did },
          { label: LOG_LINES.changed, text: loop.landing.changed },
        ]
      : []),
  ];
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

/** The planets a loop used, as pictures with their names for a screen reader. */
export function PlanetRow({ planets }: { planets: readonly number[] }) {
  return (
    <span className={v.planetRow} role="img" aria-label={planets.map((n) => planetOf(n).name).join(" ")}>
      {planets.map((n) => (
        <PlanetIcon key={n} station={n} size={26} />
      ))}
    </span>
  );
}

export function Replies({ loop }: { loop: Loop }) {
  return loop.replies.map(({ mentor, text, at }) => (
    <p key={at} className={v.reply}>
      <small>{mentor}</small>
      {text}
    </p>
  ));
}
