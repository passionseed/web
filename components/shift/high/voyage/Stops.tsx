import type { ReactNode } from "react";

import { skillAt, STOP_COPY } from "@/lib/content/shift-high/voyage-skills";
import { LOG_LINES } from "@/lib/content/shift-high/voyage";
import { finished, lastTimeAt, levelIn, timesMet, type Voyage } from "@/lib/shift-high/voyage";

import f from "./flight.module.css";

const Line = ({ label, children, strong }: { label: string; children: ReactNode; strong?: boolean }) => (
  <p data-strong={strong ? "true" : undefined}>
    <small>{label}</small>
    {children}
  </p>
);

/** Taking off, at a planet: the skill, what it is for and one thing to try. Been there: what a mentor saw, a harder thing and how it went last time. */
export function BeforeIt({ team, planet }: { team: Voyage; planet: number }) {
  const { id, name, goal, tasks } = skillAt(planet);
  const last = lastTimeAt(team, planet);
  const level = levelIn(team, id);
  return (
    <>
      <h1>
        <small>{STOP_COPY.skill}</small>
        {name}
      </h1>
      {!last && <Line label={STOP_COPY.goal}>{goal}</Line>}
      {level && (
        <blockquote>
          <small>{STOP_COPY.level(level.who.join(" "), level.level, level.mentor)}</small>
          {level.saw}
        </blockquote>
      )}
      <Line label={last ? STOP_COPY.deeper : STOP_COPY.first} strong>
        {last ? tasks[1] : tasks[0]}
      </Line>
      {last && <Line label={`${STOP_COPY.last} ${last.role}`}>{last.did}</Line>}
    </>
  );
}

/** Coming back, at the loop's last planet: the guess next to what happened, and what the team thinks now. */
export function AfterIt({ team }: { team: Voyage }) {
  const loop = finished(team).at(-1)!;
  return (
    <>
      <Line label={LOG_LINES.guess}>{loop.guess}</Line>
      <h1>
        <small>{LOG_LINES.did[loop.way]}</small>
        {loop.landing!.did}
      </h1>
      <Line label={STOP_COPY.think}>{loop.landing!.think}</Line>
      <p>{STOP_COPY.met(timesMet(team))}</p>
    </>
  );
}
