import type { ProjectRecord } from "@/lib/next/proof";
import { COUNTED } from "@/lib/next/proof/copy";

import css from "./proof.module.css";

/** The partner's own count, before and during. Shown only when both sides have enough counted days. */
export function Measured({ record, partner }: { record: Pick<ProjectRecord, "measured" | "problem">; partner: string }) {
  const { measured, problem } = record;
  if (!measured) return null;
  const { before, after, usedDays } = measured;
  const sides = [
    { label: COUNTED.before, perDay: before.perDay, days: COUNTED.days(before.days) },
    { label: COUNTED.after, perDay: after.perDay, days: COUNTED.duringDays(after.days, usedDays) },
  ];
  return (
    <div className={css.measured}>
      {sides.map(({ label, perDay, days }) => (
        <p key={label}>
          <span>{label}</span> <b>{COUNTED.perDay(perDay)}</b> <small>{days}</small>
        </p>
      ))}
      <p className={css.how}>{COUNTED.by(partner, problem.title)}</p>
    </div>
  );
}
