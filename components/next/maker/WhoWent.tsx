"use client";

import { Avatar } from "@/components/next/ui/Avatar";
import { personOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import styles from "./maker.module.css";

/** Tap the teammates who really did it. */
export function WhoWent({ teamId, who, onChange, title }: { teamId: string; who: string[]; onChange: (who: string[]) => void; title: string }) {
  const { world } = useWorld();
  const members = teamOf(world, teamId)?.memberIds ?? [];
  return (
    <fieldset className={styles.group}>
      <legend>{title}</legend>
      <div className={styles.people}>
        {members.map((id) => {
          const person = personOf(world, id);
          if (!person) return null;
          const on = who.includes(id);
          return (
            <button key={id} type="button" className={`nx-choice ${styles.person}`} aria-pressed={on} onClick={() => onChange(on ? who.filter((item) => item !== id) : [...who, id])}>
              <Avatar look={person.look} size={36} />
              {person.nick}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
