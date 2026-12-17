import { LEARN_COPY } from "@/components/hackathon/elemental/lessons/copy";
import { lessonSections } from "@/components/hackathon/elemental/lessons/model";
import { SpeakerSessions } from "@/components/hackathon/elemental/sessions/SpeakerSessions";
import type { Lesson, LessonGroup } from "@/lib/elemental/web/lessons";
import { SCHEDULE, SCHEDULE_NOTES, type ScheduleDay } from "@/lib/hackathon/elemental/guidebook";
import type { SpeakerSession } from "@/lib/elemental/web/sessions";

import { dayStates } from "./board";
import { ISLAND_COPY } from "./copy";
import styles from "./island.module.css";

/**
 * The two sheets the island opens besides its own (server-rendered, passed
 * into the map as slots): the lessons of /hackathon/island/learn, grouped by
 * workshop like that page, and the event board (the guidebook's schedule with
 * today marked in Bangkok time, then the speaker sessions). No person's data:
 * speaker names are the ones the learn page already shows.
 */

export interface IslandLearnProps {
  lessons: readonly Lesson[];
  groups: readonly LessonGroup[];
  /** Each lesson's player link, by id (the edition kept). */
  lessonHref: (lessonId: string) => string;
  /** The full learn page (the edition kept). */
  learnHref: string;
}

export function IslandLearn({ lessons, groups, lessonHref, learnHref }: IslandLearnProps) {
  const sections = lessonSections(lessons, groups);
  return (
    <section aria-labelledby="island-learn">
      <h2 id="island-learn" className={styles.sectionTitle}>
        {LEARN_COPY.listTitle}
      </h2>
      <p className={styles.panelLede}>{LEARN_COPY.listLede}</p>
      {lessons.length === 0 ? (
        <p className={styles.empty}>{LEARN_COPY.listEmpty}</p>
      ) : (
        sections.map((section, s) => (
          <div key={section.group?.title ?? "rest"} className={styles.panelGroup} data-testid="island-lesson-section">
            {section.group ? (
              <>
                <h3 className={styles.panelGroupTitle}>{section.group.title}</h3>
                <p className={styles.panelGroupWhen}>{section.group.when}</p>
              </>
            ) : null}
            <ol className={styles.panelList} aria-label={section.group?.title ?? LEARN_COPY.listTitle} data-section={s}>
              {section.lessons.map((lesson, i) => (
                <li key={lesson.id}>
                  <a href={lessonHref(lesson.id)} className={styles.panelRow}>
                    <span className={styles.plotNo} aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className={styles.panelRowBody}>
                      <span className={styles.project}>{lesson.title}</span>
                      <span className={styles.panelMeta}>{LEARN_COPY.partsCount(lesson.parts.length)}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        ))
      )}
      <a href={learnHref} className={styles.openLink}>
        {LEARN_COPY.backToList}
      </a>
    </section>
  );
}

export interface EventBoardProps {
  /** The speaker sessions (loadSessions); empty shows the schedule alone. */
  sessions: readonly SpeakerSession[];
  /** When the page was read: marks today and dims past days (Bangkok). */
  now: Date;
  schedule?: readonly ScheduleDay[];
}

export function EventBoard({ sessions, now, schedule = SCHEDULE }: EventBoardProps) {
  const states = dayStates(schedule, now);
  return (
    <section aria-labelledby="island-board">
      <h2 id="island-board" className={styles.sectionTitle}>
        {ISLAND_COPY.boardButton}
      </h2>
      <ol className={styles.schedule} data-testid="island-schedule">
        {schedule.map((d, i) => (
          <li key={d.day} className={styles.scheduleDay} data-state={states[i]} aria-current={states[i] === "today" ? "date" : undefined}>
            <p className={styles.scheduleDate}>
              {d.day}
              {states[i] === "today" ? <span className={styles.mineTag}>{ISLAND_COPY.today}</span> : null}
            </p>
            <ul className={styles.scheduleItems}>
              {d.items.map((it) => (
                <li key={it.what}>
                  {it.time ? <span className={styles.scheduleTime}>{it.time}</span> : null}
                  {it.what}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <ul className={styles.scheduleNotes}>
        {SCHEDULE_NOTES.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      {sessions.length > 0 ? (
        <div className={styles.boardSessions}>
          <SpeakerSessions sessions={sessions} source="island" />
        </div>
      ) : null}
    </section>
  );
}
