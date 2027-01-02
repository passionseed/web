import type { CSSProperties, ReactElement } from "react";

import { PICTURE_WORDS as W } from "@/lib/content/shift-high/voyage-pictures";
import type { SkillId } from "@/lib/content/shift-high/voyage-skills";

import { Page, People, Person, Phone } from "./Figures";
import p from "./story.module.css";

/** Its place in the order things come in. */
const step = (i: number) => ({ "--i": i }) as CSSProperties;

/** Two ways to ask: five who are polite, or one who tells what happened. */
function FindPeople() {
  const { wrong, right } = W["find-people"];
  return (
    <>
      <div className={p.way} data-dim="true">
        <q>{wrong.ask}</q>
        <div className={p.crowd}>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className={p.pop} style={step(i)}>
              <i>{wrong.answer}</i>
              <Person />
            </span>
          ))}
        </div>
        <p>{wrong.end}</p>
      </div>
      <div className={p.way}>
        <q>{right.ask}</q>
        <div className={`${p.teller} ${p.pop}`} style={step(6)}>
          <Person />
          {/* What happened to them, one thing after the other. */}
          <svg viewBox="0 0 220 56" aria-hidden="true">
            <path d="M6 40 C 40 4, 66 52, 104 30 S 168 8, 204 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="0.1 8" />
            {[[6, 40, 5], [104, 30, 5], [204, 24, 10]].map(([x, y, r]) => (
              <circle key={x} cx={x} cy={y} r={r} fill={r > 5 ? "var(--key)" : "currentColor"} />
            ))}
          </svg>
        </div>
        <p>{right.end}</p>
      </div>
    </>
  );
}

/** Where the others are, and the one place they are not. */
function WhiteSpace() {
  const [across, down, gap] = [7, 4, { x: 4, y: 1 }];
  const spots = Array.from({ length: across * down }, (_, i) => ({ x: i % across, y: Math.floor(i / across) }));
  return (
    <>
      <svg className={p.wide} viewBox="0 0 320 172" aria-hidden="true">
        {spots.map(({ x, y }) => {
          const [cx, cy] = [24 + x * 42 + (y % 2) * 21, 24 + y * 41];
          if (cx > 306) return null;
          if (x === gap.x && y === gap.y) return <circle key="gap" cx={cx} cy={cy} r="18" fill="none" stroke="var(--key)" strokeWidth="3" strokeDasharray="0.1 7.1" strokeLinecap="round" />;
          return <circle key={`${x}${y}`} cx={cx} cy={cy} r={14 + ((x * 5 + y * 3) % 4)} fill="currentColor" opacity="0.26" />;
        })}
      </svg>
      <ul className={p.key}>
        <li data-mark="gap">{W["white-space"].gap}</li>
        <li data-mark="taken">{W["white-space"].taken}</li>
      </ul>
    </>
  );
}

/** One day against thirty. */
function TestFirst() {
  const { small, big } = W["test-before-build"];
  return (
    <div className={p.days}>
      <div>
        <b>{small.time}</b>
        <span className={p.month} aria-hidden="true">
          <i data-on="true" />
        </span>
        <p>{small.end}</p>
      </div>
      <div data-dim="true">
        <b>{big.time}</b>
        <span className={p.month} aria-hidden="true">
          {Array.from({ length: 30 }, (_, i) => (
            <i key={i} className={p.pop} style={step(i / 4)} />
          ))}
        </span>
        <p>{big.end}</p>
      </div>
    </div>
  );
}

/** What each of the two brings, and what comes of it. */
function BuildWithAi() {
  const { us, ai, made } = W["ai-build"];
  return (
    <>
      <div className={p.sum}>
        <div className={p.pop} style={step(0)}>
          <Person />
          <b>{us.who}</b>
          <p>{us.does}</p>
        </div>
        <span aria-hidden="true">+</span>
        <div className={p.pop} style={step(2)}>
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path d="M24 3 C 26 17, 31 22, 45 24 C 31 26, 26 31, 24 45 C 22 31, 17 26, 3 24 C 17 22, 22 17, 24 3 Z" fill="currentColor" />
          </svg>
          <b>{ai.who}</b>
          <p>{ai.does}</p>
        </div>
      </div>
      <div className={`${p.made} ${p.pop}`} style={step(5)}>
        <Phone />
        <b>{made}</b>
      </div>
    </>
  );
}

/** Round and round: try, watch, mend. */
function UserTest() {
  const { steps, again } = W["user-test"];
  return (
    <div className={p.round}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {[0, 120, 240].map((turn) => (
          <g key={turn} transform={`rotate(${turn} 100 100)`}>
            <path d="M136.6 36.6 A 73.2 73.2 0 0 1 173.2 100" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 8.4" />
            <path d="M165 97 L173.4 108 L181.4 97" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}
      </svg>
      <span className={p.pop} style={step(0)}><Phone /></span>
      <span className={p.pop} style={step(2)}><Person /></span>
      <span className={p.pop} style={step(4)}><Page /></span>
      <b>{again}</b>
      <ol>
        {steps.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </div>
  );
}

/** Seven days, and then the same person again. */
function GoBack() {
  const { first, week, ask } = W["go-back"];
  return (
    <>
      <div className={p.week}>
        <span className={p.pop} style={step(0)}><Person /></span>
        <span className={p.dots} aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 7].map((day) => (
            <i key={day} className={p.pop} style={step(day)}>{day}</i>
          ))}
        </span>
        <span className={p.pop} data-key="true" style={step(8)}><Person /></span>
        <small>{first}</small>
        <small>{week}</small>
      </div>
      <q className={p.askAgain}>{ask}</q>
    </>
  );
}

/** Three minutes, three things. */
function Pitch() {
  const { time, parts, end } = W["pitch-story"];
  const [round, gap] = [2 * Math.PI * 66, 12];
  return (
    <>
      <div className={p.clock}>
        <div>
          <svg viewBox="0 0 160 160" aria-hidden="true">
            {parts.map((part, i) => (
              <circle key={part} cx="80" cy="80" r="66" fill="none" stroke={i === 2 ? "var(--key)" : "currentColor"} strokeOpacity={[1, 0.55, 1][i]} strokeWidth="13" strokeDasharray={`${round / 3 - gap} ${round}`} transform={`rotate(${-90 + i * 120 + 5} 80 80)`} />
            ))}
          </svg>
          <b>{time}</b>
        </div>
        <ol>
          {parts.map((part, i) => (
            <li key={part} className={p.pop} style={step(i * 2)}>{part}</li>
          ))}
        </ol>
      </div>
      <p className={p.end}>
        <People count={3} />
        {end}
      </p>
    </>
  );
}

const PICTURES: Partial<Record<SkillId, () => ReactElement>> = {
  "find-people": FindPeople,
  "white-space": WhiteSpace,
  "test-before-build": TestFirst,
  "ai-build": BuildWithAi,
  "user-test": UserTest,
  "go-back": GoBack,
  "pitch-story": Pitch,
};

/** What a skill is and why it matters, at a glance. The words are in lib/content/shift-high/voyage-pictures.ts. */
export function SkillPicture({ id }: { id: SkillId }) {
  const Picture = PICTURES[id];
  return Picture ? <div className={p.picture}><Picture /></div> : null;
}
