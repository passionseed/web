import Link from "next/link";
import type { ReactNode } from "react";

import type { Lesson, LessonGroup } from "@/lib/elemental/web/lessons";
import type { LessonViewer } from "@/lib/elemental/web/learn-actions";

import { LEARN_COPY } from "./copy";
import styles from "./learn.module.css";
import { lessonSections, lessonStatus, lessonThumbnail, type LessonListStatus } from "./model";
import { ViewerBanner } from "./ViewerBanner";

export interface LessonListProps {
  lessons: readonly Lesson[];
  /** The workshops the lessons were cut from: one headed section each. None: one plain list. */
  groups?: readonly LessonGroup[];
  viewer: LessonViewer;
  /** Each lesson's player link, by lesson id (the edition kept). */
  lessonHref: (lessonId: string) => string;
  islandHref: string;
  /** Shown under the lessons, inside the page (the speaker sessions, HAC-120). */
  extra?: ReactNode;
}

/** A lesson's 16:9 picture, or a plain box when it has none. */
function LessonThumb({ lesson }: { lesson: Lesson }) {
  const src = lessonThumbnail(lesson);
  return (
    <span className={styles.lessonThumb} data-testid="lesson-thumb">
      {/* eslint-disable-next-line @next/next/no-img-element -- small local jpgs or YouTube's own; images are unoptimized in next.config */}
      {src ? <img src={src} alt={lesson.title} loading="lazy" decoding="async" width={320} height={180} /> : null}
    </span>
  );
}

function statusText(status: LessonListStatus): string {
  if (status.kind === "finished") return LEARN_COPY.statusFinished;
  if (status.kind === "progress") return LEARN_COPY.statusProgress(status.done, status.total);
  return LEARN_COPY.statusNew;
}

/**
 * The lesson list: one section per workshop, one card per lesson with the
 * viewer's own progress, numbered from 01 in each section. Pulled, never pushed.
 */
export function LessonList({ lessons, groups = [], viewer, lessonHref, islandHref, extra }: LessonListProps) {
  const sections = lessonSections(lessons, groups);
  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <nav className={styles.topNav}>
          <Link href={islandHref} className={styles.textLink}>
            {LEARN_COPY.toIsland}
          </Link>
        </nav>
        <header className={styles.header}>
          <h1>{LEARN_COPY.listTitle}</h1>
          <p>{LEARN_COPY.listLede}</p>
        </header>
        <ViewerBanner mode={viewer.mode} reason={viewer.reason} />
        {lessons.length === 0 ? (
          <p className={styles.dim}>{LEARN_COPY.listEmpty}</p>
        ) : (
          <div className={styles.sections} data-testid="lesson-list">
            {sections.map((section, s) => {
              const headingId = `lesson-section-${s}`;
              return (
                <section
                  key={section.group?.title ?? "rest"}
                  className={styles.section}
                  aria-labelledby={section.group ? headingId : undefined}
                  data-testid="lesson-section"
                >
                  {section.group && (
                    <header className={styles.sectionHeader}>
                      <h2 id={headingId} className={styles.sectionTitle}>
                        {section.group.title}
                      </h2>
                      <p className={styles.sectionWhen}>
                        {section.group.when}
                        {section.group.shortsPlaylist && (
                          <>
                            {" · "}
                            <a
                              href={section.group.shortsPlaylist}
                              className={styles.sectionLink}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {LEARN_COPY.shortsLink}
                            </a>
                          </>
                        )}
                      </p>
                    </header>
                  )}
                  <ol className={styles.lessonList}>
                    {section.lessons.map((lesson, i) => {
                      const status = lessonStatus(lesson, viewer);
                      return (
                        <li key={lesson.id}>
                          <Link href={lessonHref(lesson.id)} className={styles.lessonCard} data-status={status.kind}>
                            <LessonThumb lesson={lesson} />
                            <span className={styles.lessonBody}>
                              <span className={styles.lessonHead}>
                                <span className={styles.lessonNo} aria-hidden="true">
                                  {String(i + 1).padStart(2, "0")}
                                </span>
                                <span className={styles.lessonTitle}>{lesson.title}</span>
                              </span>
                              <span className={styles.lessonMeta}>
                                {LEARN_COPY.partsCount(lesson.parts.length)} · {statusText(status)}
                              </span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })}
          </div>
        )}
        {extra}
      </div>
    </main>
  );
}
