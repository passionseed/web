import type { AdminIslandOpens } from "@/lib/shift-island/daily";

import { thaiShortDate } from "../copy";
import island from "../island.module.css";
import { DAILY_ADMIN } from "./copy";

/**
 * The admin overview's opens section (20261130100000): the last 7 Bangkok
 * days, how many students opened the island and wrote a daily line each day,
 * and how many did on 4 or more days. Students only, counts only.
 */
export function AdminOpens({ opens }: { opens: AdminIslandOpens }) {
  return (
    <section aria-label={DAILY_ADMIN.heading}>
      <h3 className={island.detailHeading}>{DAILY_ADMIN.heading}</h3>
      <p>{DAILY_ADMIN.opened4plus(opens.opened4plus, opens.students)}</p>
      <p>{DAILY_ADMIN.wrote4plus(opens.wrote4plus)}</p>
      <p className={island.hint}>{DAILY_ADMIN.openedAny(opens.openedAny)}</p>
      <ul>
        {opens.days.map((d) => (
          <li key={d.day} className={island.hint}>
            {DAILY_ADMIN.day(thaiShortDate(d.day), d.opened, d.wrote)}
          </li>
        ))}
      </ul>
      <p className={island.hint}>{DAILY_ADMIN.note}</p>
    </section>
  );
}
