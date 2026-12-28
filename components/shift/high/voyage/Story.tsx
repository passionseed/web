import type { ReactNode } from "react";

import { Fold } from "@/components/shift/high/loop/Fold";
import { lessonHref } from "@/lib/content/shift-high/stops";
import { circleOf, LOG_LINES, planetOf } from "@/lib/content/shift-high/voyage";
import type { About } from "@/lib/content/shift-high/voyage-about";
import { PEOPLE_COPY, skillAt, skillOf, STOP_COPY } from "@/lib/content/shift-high/voyage-skills";
import { finished, lastTimeAt, levelIn, timesMet, type Voyage } from "@/lib/shift-high/voyage";

import { People, Person } from "./Figures";
import { Planet } from "./Planet";
import { SkillPicture } from "./SkillPicture";
import p from "./story.module.css";

const Part = ({ label, children }: { label: string; children: ReactNode }) => (
  <section>
    <h2>{label}</h2>
    {typeof children === "string" ? <p>{children}</p> : children}
  </section>
);
/** What someone says, with who says it beside it. */
const Says = ({ children }: { children: ReactNode }) => (
  <div className={p.says}>
    <Person />
    <div>{children}</div>
  </div>
);

/** How many people a line asks for: "ครบ 5 คน". 0: it does not say. */
const peopleIn = (line: string): number => Number(/(\d+) คน/.exec(line)?.[1] ?? 0);
/** The planet comes nearer from one level to the next, in pixels. Saturn less, for its ring. */
const nearer = (planet: number, level: number) => [34, planet === 6 ? 44 : 60][level];

/** The whole skill as a picture: what it is and why, the way from level to level, how one knows, and what a mentor asks. The full sentences are folded away. */
export function AboutIt({ team, planet, about }: { team: Voyage; planet: number; about?: About }) {
  const { id, tasks } = skillAt(planet);
  const { know, honest, lessons, how } = planetOf(planet);
  const last = lastTimeAt(team, planet);
  const level = levelIn(team, id);
  return (
    <>
      <SkillPicture id={id} />
      <ol className={p.levels}>
        {tasks.map((task, i) => (
          <li key={task}>
            <Planet n={planet} size={nearer(planet, i)} />
            <div>
              <h2>{STOP_COPY.levels[i]}</h2>
              <p>{task}</p>
              {level?.level === i + 1 && <p className={p.saw}>{`${STOP_COPY.level(level.who.join(" "), level.level, level.mentor)} ${level.saw}`}</p>}
            </div>
          </li>
        ))}
      </ol>
      {last && <Part label={`${STOP_COPY.last} ${last.role}`}>{last.did}</Part>}
      <Part label={STOP_COPY.know}>
        <ul className={p.signs}>
          {know.map((line) => (
            <li key={line} data-count={peopleIn(line) > 1 ? "true" : undefined}>
              {peopleIn(line) > 1 && <People count={peopleIn(line)} />}
              {line}
            </li>
          ))}
        </ul>
        {honest && <p className={p.honest}>{honest}</p>}
      </Part>
      {about && (
        <Part label={STOP_COPY.asks}>
          <Says>{about.mentorAsks}</Says>
        </Part>
      )}
      <div className={about || how ? p.folds : undefined}>
        {about && (
          <Fold label={STOP_COPY.inWords}>
            {about.what && <p>{about.what}</p>}
            <p>{about.why}</p>
          </Fold>
        )}
        {[how, how?.more].map(
          (part) =>
            part && (
              <Fold key={part.label} label={part.label}>
                <ol>
                  {part.steps.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
              </Fold>
            ),
        )}
      </div>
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
    </>
  );
}

/** The whole loop that just closed: whom it went to (a role, never a name), the guess and what happened on one line, how many people, and what a mentor wrote. */
export function AboutLoop({ team }: { team: Voyage }) {
  const loop = finished(team).at(-1)!;
  const { did, think, people } = loop.landing!;
  return (
    <>
      <p data-strong="true">{loop.question}</p>
      <Part label={STOP_COPY.went}>{`${loop.role} (${circleOf(loop.circle)?.label})`}</Part>
      <ol className={p.turned}>
        {[
          { label: LOG_LINES.guess, line: loop.guess },
          { label: LOG_LINES.did[loop.way], line: did },
          { label: STOP_COPY.think, line: think },
        ].map(({ label, line }) => (
          <li key={label}>
            <h2>{label}</h2>
            <p>{line}</p>
          </li>
        ))}
      </ol>
      <Part label={PEOPLE_COPY.row}>
        <People count={Math.min(people, SHOWN)} all={Math.min(timesMet(team), SHOWN)} />
        <p>{STOP_COPY.people(people, timesMet(team))}</p>
      </Part>
      {loop.replies.length === 0 && <Part label={STOP_COPY.reply}>{STOP_COPY.noReply}</Part>}
      {loop.replies.map(({ mentor, text, level }, i) => (
        <Part key={i} label={mentor}>
          <Says>
            {text && <p>{text}</p>}
            {level && <p>{`${level.who.join(" ")} ได้เลเวล ${level.level} ${skillOf(level.skill).name}: ${level.saw}`}</p>}
          </Says>
        </Part>
      ))}
    </>
  );
}
/** More people than this are only counted. */
const SHOWN = 24;
