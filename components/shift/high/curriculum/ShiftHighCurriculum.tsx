import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { highAnuphan, highTrirong } from "@/components/shift/high/fonts";
import { aboutSkill, END, EVERY_LOOP, FIRST_LOOP_PLANETS, HEAD, LOOP, MONTH, PLANETS, SECTIONS, SKY, TEAM, type Planet, type Skill } from "@/lib/content/shift-high/curriculum";

import s from "./curriculum.module.css";

/**
 * The whole SHIFT High curriculum in one calm scroll: what a loop is, the month, the 7 planets with the skill each one
 * trains, how a team works, and what counts as done. The words are in lib/content/shift-high/curriculum.ts.
 * `inSite`: inside SiteChrome, whose floating header carries the logo, so the top row starts below it
 * and Shift[High] becomes a small link back.
 */
export function ShiftHighCurriculum({ inSite = false }: { inSite?: boolean }) {
  return (
    <main className={`${s.page} ${highAnuphan.variable} ${highTrirong.variable}`}>
      <div className={s.stars} aria-hidden="true" />
      <div className={s.light} aria-hidden="true" />
      <div className={s.wrap} style={inSite ? { paddingTop: "var(--site-nav-h)" } : undefined}>
        <header className={s.top}>
          <Link className={inSite ? s.back : s.wordmark} href="/shift-high">
            {inSite ? "← Shift[High]" : "Shift[High]"}
          </Link>
        </header>
        <h1 className={s.title}>{HEAD.title}</h1>
        <p className={s.lead}>{HEAD.lead}</p>
      </div>

      <nav className={s.jump} aria-label="ไปที่">
        <div className={s.jumpRow}>
          {SECTIONS.map(({ id, tab }) => (
            <a key={id} className={s.jumpLink} href={`#${id}`}>
              {tab}
            </a>
          ))}
        </div>
      </nav>

      <div className={`${s.wrap} ${s.end}`}>
        <Section id={LOOP.id} title={LOOP.title}>
          <ol className={s.steps}>
            {LOOP.steps.map((step) => (
              <li key={step.do}>
                <h3>{step.do}</h3>
                <p>{step.how}</p>
              </li>
            ))}
          </ol>
          <h3 className={s.sub}>{LOOP.prompts.title}</h3>
          <p className={s.quiet}>{LOOP.prompts.hint}</p>
          <ul className={s.list}>
            {LOOP.prompts.asks.map((ask) => (
              <li key={ask}>{ask}</li>
            ))}
          </ul>
        </Section>

        <Section id={MONTH.id} title={MONTH.title} lead={MONTH.lead}>
          <dl className={s.month}>
            {MONTH.parts.map(({ when, name, what }) => (
              <div key={when}>
                <dt>{when}</dt>
                <dd>
                  <strong>{name}</strong>
                  {what}
                </dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id={SKY.id} title={SKY.title} lead={SKY.lead}>
          <p className={s.quiet}>{SKY.levels}</p>
          {PLANETS.map((planet) => (
            <PlanetBlock key={planet.n} planet={planet} />
          ))}
          <h3 className={s.sub}>{SKY.every.title}</h3>
          <p className={s.quiet}>{SKY.every.lead}</p>
          {EVERY_LOOP.map((skill) => (
            <article key={skill.name} className={s.everyLoop}>
              <Levels skill={skill} />
              <More skill={skill} />
            </article>
          ))}
        </Section>

        <Section id={TEAM.id} title={TEAM.title}>
          {TEAM.rules.map(({ name, what }) => (
            <div key={name} className={s.rule}>
              <h3>{name}</h3>
              <p>{what}</p>
            </div>
          ))}
        </Section>

        <Section id={END.id} title={END.title}>
          <dl className={s.verdict}>
            <div>
              <dt>{END.labels.yes}</dt>
              <dd>{END.yes}</dd>
            </div>
            <div>
              <dt>{END.labels.no}</dt>
              <dd>{END.no}</dd>
            </div>
          </dl>
          <p className={s.quiet}>{END.after}</p>
        </Section>
      </div>
    </main>
  );
}

function Section({ id, title, lead, children }: { id: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id} className={s.section} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={s.sectionTitle}>
        {title}
      </h2>
      {lead && <p className={s.sectionLead}>{lead}</p>}
      {children}
    </section>
  );
}

function PlanetBlock({ planet }: { planet: Planet }) {
  return (
    <article className={s.planet}>
      <Image src={`/shift-high/voyage/planet-${planet.n}-cold.webp`} alt="" width={72} height={72} unoptimized />
      <div>
        <h3 className={s.question}>{planet.question}</h3>
        {FIRST_LOOP_PLANETS.includes(planet.n) && <p className={s.first}>{SKY.first}</p>}
        <Levels skill={planet} />
        <More skill={planet} know={planet.know} />
      </div>
    </article>
  );
}

function Levels({ skill: { name, levels } }: { skill: Skill }) {
  return (
    <>
      <p className={s.skill}>{name}</p>
      <ol className={s.levels}>
        {levels.map((task, i) => (
          <li key={task}>
            <span className={s.lv}>เลเวล {i + 1}</span> {task}
          </li>
        ))}
      </ol>
    </>
  );
}

/** The longer reading, closed until asked for. A plain <details>, so it also opens without JavaScript and from "find in page". */
function More({ skill, know }: { skill: Skill; know?: Planet["know"] }) {
  const about = aboutSkill(skill);
  if (!about && !know) return null;
  return (
    <details className={s.more}>
      <summary>
        {SKY.more}
        <span className={s.srOnly}> {skill.name}</span>
      </summary>
      <dl>
        {about?.what && <Term label={SKY.what}>{about.what}</Term>}
        {about && <Term label={SKY.why}>{about.why}</Term>}
        {know && (
          <Term label={SKY.know}>
            <ul className={s.list}>
              {know.map((sign) => (
                <li key={sign}>{sign}</li>
              ))}
            </ul>
          </Term>
        )}
        {about && <Term label={SKY.asks}>{about.mentorAsks}</Term>}
      </dl>
    </details>
  );
}

const Term = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);
