import type { Person } from "@/lib/me/types";
import { initialOf } from "@/lib/shift-high/teamPage";

import s from "./me.module.css";

/** The people in a team, each with a picture or their initial. First names only: students are minors. */
export function Crew({ people }: { people: Person[] }) {
  return (
    <ul className={s.members} aria-label="คนในทีม">
      {people.map((p) => (
        <li key={p.id} className={s.member}>
          {p.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={s.avatar} src={p.avatarUrl} alt="" />
          ) : (
            <span className={s.avatar} aria-hidden="true">
              {initialOf(p.name)}
            </span>
          )}
          <span className={s.memberName}>{p.name}</span>
        </li>
      ))}
    </ul>
  );
}
