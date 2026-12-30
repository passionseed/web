"use client";

import { Avatar } from "@/components/next/ui/Avatar";
import { personOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import styles from "./maker.module.css";

interface WhoProps {
  teamId: string;
  who: string[];
  onChange: (who: string[]) => void;
  title: string;
  /** One small row, to sit right above a send button. */
  compact?: boolean;
  /** Going to see someone takes two. Unpicking below this isn't possible. */
  pair?: boolean;
}

/** Tap the teammates who really did it. */
export function WhoWent({ teamId, who, onChange, title, compact, pair }: WhoProps) {
  const { world } = useWorld();
  const members = teamOf(world, teamId)?.memberIds ?? [];
  const full = pair && who.length <= 2;
  return (
    <div className={styles.group} role="group" aria-label={title}>
      <div className={compact ? styles.compact : styles.group}>
        <span className={styles.groupName} aria-hidden>
          {title}
        </span>
        <div className={styles.people}>
          {members.map((id) => {
            const person = personOf(world, id);
            if (!person) return null;
            const on = who.includes(id);
            return (
              <button key={id} type="button" className={`nx-choice ${styles.person}`} aria-pressed={on} aria-disabled={(on && full) || undefined} onClick={() => !(on && full) && onChange(on ? who.filter((item) => item !== id) : [...who, id])}>
                <Avatar look={person.look} size={compact ? 28 : 36} />
                {person.nick}
              </button>
            );
          })}
        </div>
      </div>
      {pair && <p className="nx-small nx-soft">ไปอย่างน้อยสองคนเสมอ</p>}
    </div>
  );
}
