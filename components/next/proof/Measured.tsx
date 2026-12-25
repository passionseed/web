import type { ProjectRecord } from "@/lib/next/proof";
import { COUNTED } from "@/lib/next/proof/copy";

import css from "./proof.module.css";

/** The partner's own count, before and during. Shown only when both sides have enough counted days. */
export function Measured({ measured, partner }: { measured: ProjectRecord["measured"]; partner: string }) {
  if (!measured) return null;
  const sides = [
    { label: COUNTED.before, side: measured.before },
    { label: COUNTED.after, side: measured.after },
  ];
  return (
    <div className={css.measured}>
      {sides.map(({ label, side }) => (
        <p key={label}>
          <span>{label}</span> <b>{COUNTED.perDay(side.perDay)}</b> <small>{COUNTED.days(side.days)}</small>
        </p>
      ))}
      <p className={css.how}>{COUNTED.by(partner)}</p>
    </div>
  );
}
