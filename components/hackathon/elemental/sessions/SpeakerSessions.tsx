import {
  sessionAnchor,
  sessionLinks,
  trackedPath,
  type SessionSource,
  type SpeakerSession,
} from "@/lib/elemental/web/sessions";

import styles from "./sessions.module.css";

/** Copy. New Thai lines are marked [TH-REVIEW] until a native reviewer checks them. */
export const SESSIONS_COPY = {
  title: "ดูย้อนหลัง จากวิทยากร", // [TH-REVIEW]
  lede: "คลิปเต็มกับคลิปสั้นของแต่ละครั้ง อยู่ตรงนี้ที่เดียว", // [TH-REVIEW]
  by: (speaker: string) => `โดย ${speaker}`,
  clips: "คลิปสั้น", // [TH-REVIEW]
  none: "ยังไม่มีคลิปของครั้งนี้", // [TH-REVIEW]
} as const;

export interface SpeakerSessionsProps {
  sessions: readonly SpeakerSession[];
  /** Where the viewer came from, stored with each open: island, or calendar when they followed its link. */
  source: Extract<SessionSource, "island" | "calendar">;
}

/**
 * Every speaker session in one list on Island learn (HAC-120): the speaker,
 * the full recording, the short clips and the Shorts playlist. Each link goes
 * through the tracked redirect, which records the open and sends on.
 * One flat list, no card inside a card.
 */
export function SpeakerSessions({ sessions, source }: SpeakerSessionsProps) {
  if (!sessions.length) return null;
  return (
    <section className={styles.wrap} aria-labelledby="speaker-sessions-title" data-testid="speaker-sessions">
      <header className={styles.header}>
        <h2 id="speaker-sessions-title" className={styles.title}>
          {SESSIONS_COPY.title}
        </h2>
        <p className={styles.lede}>{SESSIONS_COPY.lede}</p>
      </header>
      <ol className={styles.list}>
        {sessions.map((session) => {
          const links = sessionLinks(session);
          const main = links.filter((l) => l.kind !== "clip");
          const clips = links.filter((l) => l.kind === "clip");
          return (
            <li key={session.id} id={sessionAnchor(session.id)} className={styles.session} data-testid="speaker-session">
              <h3 className={styles.sessionTitle}>{session.title}</h3>
              <p className={styles.meta}>
                {session.when}
                {session.speaker ? ` · ${SESSIONS_COPY.by(session.speaker)}` : null}
              </p>
              {links.length === 0 ? (
                <p className={styles.meta}>{SESSIONS_COPY.none}</p>
              ) : (
                <>
                  {main.length > 0 && (
                    <p className={styles.mainLinks}>
                      {main.map((l) => (
                        <a
                          key={l.key}
                          href={trackedPath(session.id, l.key, source)}
                          className={styles.link}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {l.label}
                        </a>
                      ))}
                    </p>
                  )}
                  {clips.length > 0 && (
                    <>
                      <p className={styles.clipsLabel}>{SESSIONS_COPY.clips}</p>
                      <ul className={styles.clips}>
                        {clips.map((l) => (
                          <li key={l.key}>
                            <a
                              href={trackedPath(session.id, l.key, source)}
                              className={styles.link}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {l.label}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
