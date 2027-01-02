import { MYTCAS_LINK } from "@/lib/content/tcas-dates";
import { GRADE_COPY, TIME_COPY, WINDOWS_COPY } from "@/lib/me/tcas-copy";
import type { DateRow, TimeLeft as Time } from "@/lib/me/time";
import type { Grade } from "@/lib/tcas/year";

import { GradePicker } from "./GradePicker";
import s from "./me.module.css";
import { Go, Links, Section } from "./parts";

/** How long until their TCAS, or the one-tap question that tells us. `leads`: it is the page's title. */
export function TimeLeft({ time, leads, demoLinks }: { time: Time; leads: boolean; demoLinks?: Record<Grade, string> }) {
  const title = time.answered ? time.title : GRADE_COPY.question;
  const text = time.answered ? time.text : GRADE_COPY.why;
  const Title = leads ? "h1" : "h2";
  const heading = title ?? (leads ? TIME_COPY.none : null);
  return (
    <section className={leads ? s.top : s.section} aria-label={heading ? undefined : GRADE_COPY.change} aria-labelledby={heading ? "time-heading" : undefined}>
      {heading && (
        <Title id="time-heading" className={leads ? s.title : s.heading}>
          {heading}
        </Title>
      )}
      {text && <p className={s.text}>{text}</p>}
      <Dates rows={time.dates} />
      {time.more && <Links links={[time.more]} />}
      <GradePicker grade={time.grade} answered={time.answered} demoLinks={demoLinks} />
    </section>
  );
}

/** Round 1 at the universities we have checked. Nothing at all once the last one has closed. */
export function UniversityDates({ rows }: { rows: DateRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Section title={WINDOWS_COPY.title}>
      <Dates rows={rows} />
      <p className={s.caveat}>{WINDOWS_COPY.caveat}</p>
      <Links links={[{ href: MYTCAS_LINK, label: WINDOWS_COPY.rest }]} />
    </Section>
  );
}

function Dates({ rows }: { rows: DateRow[] }) {
  if (rows.length === 0) return null;
  return (
    <ul className={s.dates}>
      {rows.map(({ what, when, note, href }) => (
        <li key={`${what}-${when}`} className={s.date}>
          <span>
            {href ? <Go link={{ href, label: what }} className={s.link} /> : what}
            {note && <span className={s.dateNote}>{note}</span>}
          </span>
          <span className={s.dateWhen}>{when}</span>
        </li>
      ))}
    </ul>
  );
}
