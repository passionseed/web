import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";

import s from "./loop.module.css";
import { Back } from "./LoopShell";
import w from "./send.module.css";

type AskScreenProps = {
  ask: string;
  under?: string;
  /** Shown right above the question, when the answer belongs next to it. */
  above?: ReactNode;
  /** Where this question stands among those that must be answered. -1: it is an extra, opened from the last look. */
  place: number;
  count: number;
  /** The way out from the first question. */
  home: { href: string; label: string };
  onBack: () => void;
  /** What is still missing, said only once someone tries to go on. */
  gap: string | null;
  onNext: () => void;
  /** The button's words, or null where picking an answer goes on by itself. */
  next?: string | null;
  children: ReactNode;
};

/** One question on its own screen. Give it a `key`, so each question starts fresh. */
export function AskScreen({ ask, under, above, place, count, home, onBack, gap, onNext, next, children }: AskScreenProps) {
  const [tried, setTried] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  // The page did not change, so a screen reader is told that the question did.
  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (gap) setTried(true);
    else onNext();
  };
  const usual = place >= 0 ? "ต่อไป" : "เสร็จแล้ว";
  const button = next === undefined ? usual : next;

  return (
    <form className={`${s.form} ${w.ask}`} onSubmit={submit} noValidate>
      {place === 0 ? (
        <Back href={home.href}>{home.label}</Back>
      ) : (
        <button type="button" className={s.back} onClick={onBack}>
          ← กลับ
        </button>
      )}
      {place >= 0 && (
        <div className={w.bar} role="img" aria-label={`ข้อ ${place + 1} จาก ${count}`}>
          <i style={{ transform: `scaleX(${(place + 1) / count})` }} />
        </div>
      )}
      {above}
      <h1 id="ask" ref={title} tabIndex={-1} className={m.title}>
        {ask}
      </h1>
      {under && <p className={s.goal}>{under}</p>}
      {children}
      {tried && gap && (
        <p className={s.gap} role="alert">
          {gap}
        </p>
      )}
      {button && (
        <button type="submit" className={s.main}>
          {button}
        </button>
      )}
    </form>
  );
}

/** Big buttons, one answer each. */
export function Picks<T extends string>({ options, chosen, onPick }: { options: readonly { value: T; label: string }[]; chosen: T | null; onPick: (value: T) => void }) {
  return (
    <div className={w.picks}>
      {options.map(({ value, label }) => (
        <button key={value} type="button" aria-pressed={chosen === value} onClick={() => onPick(value)}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Words to start from. Whoever taps one can still change it. */
export function Starters({ lines, onPick }: { lines: readonly string[]; onPick: (line: string) => void }) {
  return (
    <div className={s.chips}>
      {lines.map((line) => (
        <button key={line} type="button" onClick={() => onPick(line)}>
          {line}
        </button>
      ))}
    </div>
  );
}

/** One answer on the last look, or the offer to add one that may be skipped. */
export function LookRow({ label, text, add, onEdit }: { label: string; text: string; add?: string; onEdit: () => void }) {
  return (
    <li>
      <button type="button" onClick={onEdit}>
        <span>
          <small>{label}</small>
          {text || `+ ${add}`}
        </span>
        <u>{text ? "แก้" : "ข้ามได้"}</u>
      </button>
    </li>
  );
}
