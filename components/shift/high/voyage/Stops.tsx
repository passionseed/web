import type { ReactNode } from "react";

import { LOG_LINES, planetOf } from "@/lib/content/shift-high/voyage";
import { skillAt, STOP_COPY } from "@/lib/content/shift-high/voyage-skills";
import { finished, lastTimeAt, type Voyage } from "@/lib/shift-high/voyage";

const Line = ({ label, children, strong }: { label: string; children: ReactNode; strong?: boolean }) => (
  <p data-strong={strong ? "true" : undefined}>
    <small>{label}</small>
    {children}
  </p>
);

/** Taking off, at a planet: the skill and one thing to try, a harder one for a team that has been there. */
export function BeforeIt({ team, planet }: { team: Voyage; planet: number }) {
  const { name, tasks } = skillAt(planet);
  const last = lastTimeAt(team, planet);
  return (
    <>
      <h1>
        <small>{`${planetOf(planet).name} · ${STOP_COPY.skill}`}</small>
        {name}
      </h1>
      <Line label={last ? STOP_COPY.deeper : STOP_COPY.first} strong>
        {last ? tasks[1] : tasks[0]}
      </Line>
    </>
  );
}

/** Coming back, at the loop's last planet: the guess next to what happened. */
export function AfterIt({ team }: { team: Voyage }) {
  const loop = finished(team).at(-1)!;
  return (
    <>
      <Line label={`${planetOf(loop.planets.at(-1)!).name} · ${LOG_LINES.guess}`}>{loop.guess}</Line>
      <h1>
        <small>{LOG_LINES.did[loop.way]}</small>
        {loop.landing!.did}
      </h1>
    </>
  );
}
