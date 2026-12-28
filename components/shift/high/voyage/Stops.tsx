import type { ReactNode } from "react";

import { lessonHref } from "@/lib/content/shift-high/stops";
import { circleOf, LOG_LINES, planetOf } from "@/lib/content/shift-high/voyage";
import type { About } from "@/lib/content/shift-high/voyage-about";
import { PEOPLE_COPY, skillAt, skillOf, STOP_COPY } from "@/lib/content/shift-high/voyage-skills";
import { finished, lastTimeAt, levelIn, timesMet, type Voyage } from "@/lib/shift-high/voyage";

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
        <small>{STOP_COPY.skill}</small>
        {name}
      </h1>
      <Line label={last ? STOP_COPY.deeper : STOP_COPY.first} strong>
        {last ? tasks[1] : tasks[0]}
      </Line>
    </>
  );
}

/** The whole skill: how it went before, what it is and why, both levels, and how to learn it. */
export function AboutIt({ team, planet, about }: { team: Voyage; planet: number; about?: About }) {
  const { id, tasks } = skillAt(planet);
  const { know, honest, lessons, how } = planetOf(planet);
  const last = lastTimeAt(team, planet);
  const level = levelIn(team, id);
  return (
    <>
      {about?.what && <Part label={STOP_COPY.what}>{about.what}</Part>}
      {about && <Part label={STOP_COPY.why}>{about.why}</Part>}
      {level && <Part label={STOP_COPY.level(level.who.join(" "), level.level, level.mentor)}>{level.saw}</Part>}
      {last && <Part label={`${STOP_COPY.last} ${last.role}`}>{last.did}</Part>}
      {tasks.map((task, i) => (
        <Part key={task} label={STOP_COPY.levels[i]}>
          {task}
        </Part>
      ))}
      <Part label={STOP_COPY.know}>
        <List lines={know} />
        {honest}
      </Part>
      {about && <Part label={STOP_COPY.asks}>{about.mentorAsks}</Part>}
      {lessons && (
        <Part label={STOP_COPY.lessons}>
          <ul data-links="true">
            {lessons.map(({ id: lesson, label }) => (
              <li key={lesson}>
                <a href={lessonHref(lesson)} target="_blank" rel="noreferrer">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </Part>
      )}
      {[how, how?.more].map(
        (part) =>
          part && (
            <Part key={part.label} label={part.label}>
              <List lines={part.steps} />
            </Part>
          ),
      )}
    </>
  );
}

const Part = ({ label, children }: { label: string; children: ReactNode }) => (
  <section>
    <h2>{label}</h2>
    {typeof children === "string" ? <p>{children}</p> : children}
  </section>
);
const List = ({ lines }: { lines: readonly string[] }) => (
  <ul>
    {lines.map((line) => (
      <li key={line}>{line}</li>
    ))}
  </ul>
);

/** Coming back, at the loop's last planet: the guess next to what happened. */
export function AfterIt({ team }: { team: Voyage }) {
  const loop = finished(team).at(-1)!;
  return (
    <>
      <Line label={LOG_LINES.guess}>{loop.guess}</Line>
      <h1>
        <small>{LOG_LINES.did[loop.way]}</small>
        {loop.landing!.did}
      </h1>
    </>
  );
}

/** The whole loop that just closed: what the team asked, whom it went to (a role, never a name), what came of it and what a mentor wrote. */
export function AboutLoop({ team }: { team: Voyage }) {
  const loop = finished(team).at(-1)!;
  const { did, think, people } = loop.landing!;
  return (
    <>
      <p data-strong="true">{loop.question}</p>
      <Part label={STOP_COPY.went}>{`${loop.role} (${circleOf(loop.circle)?.label})`}</Part>
      <Part label={LOG_LINES.guess}>{loop.guess}</Part>
      <Part label={LOG_LINES.did[loop.way]}>{did}</Part>
      <Part label={STOP_COPY.think}>{think}</Part>
      <Part label={PEOPLE_COPY.row}>{STOP_COPY.people(people, timesMet(team))}</Part>
      {loop.replies.length === 0 && <Part label={STOP_COPY.reply}>{STOP_COPY.noReply}</Part>}
      {loop.replies.map(({ mentor, text, level }, i) => (
        <Part key={i} label={mentor}>
          {text && <p>{text}</p>}
          {level && <p>{`${level.who.join(" ")} ได้เลเวล ${level.level} ${skillOf(level.skill).name}: ${level.saw}`}</p>}
        </Part>
      ))}
    </>
  );
}
