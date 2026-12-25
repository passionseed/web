import type { Person } from "@/lib/next/types";
import { Avatar } from "@/components/next/ui/Avatar";
import { answersTo } from "./talk";
import styles from "./maker.module.css";

interface ThreadProps {
  owner: Person;
  ask: string[];
  heard: string[];
  asked: string[];
  /** How many of the asked questions have their answer. */
  answered: number;
}

/** The conversation so far. A screen reader hears each new answer. */
export function TalkThread({ owner, ask, heard, asked, answered }: ThreadProps) {
  return (
    <div>
      <div className="nx-row">
        <Avatar look={owner.look} size={72} />
        <h2>{owner.nick}</h2>
      </div>
      <div className={styles.thread} role="log" aria-live="polite">
        {asked.map((question, index) => (
          <div key={question} className={styles.turn}>
            <p className={`${styles.bubble} ${styles.mine} nx-rise`}>
              <span className="sr-only">เรา: </span>
              {question}
            </p>
            {index < answered &&
              answersTo(ask, heard, question).map((line, at) => (
                <p key={line} className={`${styles.bubble} nx-rise`} style={{ "--i": at * 5 } as React.CSSProperties}>
                  <span className="sr-only">{owner.nick}: </span>
                  {line}
                </p>
              ))}
          </div>
        ))}
        {asked.length > answered && (
          <p className={styles.bubble} aria-hidden>
            …
          </p>
        )}
      </div>
    </div>
  );
}
