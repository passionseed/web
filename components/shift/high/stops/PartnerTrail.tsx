import { PARTNER_STEPS, partnerSteps, type Place, STOPS_COPY } from "@/lib/content/shift-high/stops";

import s from "./partner.module.css";

const COPY = STOPS_COPY.partner;

/**
 * How close the team is to a real place that uses its product: the steps made, and the next one. A team
 * nobody has said yes to sees what it does instead, never a row of empty steps. `place` is null until
 * the team has found one.
 */
export function PartnerTrail({ stop, place }: { stop: number; place: Place | null }) {
  const alone = place === null && stop > 3;
  const made = partnerSteps(stop, place !== null);
  const steps = alone ? PARTNER_STEPS.slice(0, made) : PARTNER_STEPS;
  const next = PARTNER_STEPS[made];
  const locked = place !== null && !place.checked;
  return (
    <section className={s.trail} aria-label={COPY.title}>
      <h2>{alone ? COPY.none.title : COPY.title}</h2>
      {place && <p className={s.place}>{place.name}</p>}
      <ol data-short={alone ? "true" : undefined}>
        {steps.map((step, i) => (
          <li key={step.stop} data-made={i < made ? "true" : "false"}>
            <i aria-hidden="true" />
            {step.label}
            <span className="sr-only">{i < made ? " แล้ว" : " ยังไม่ถึง"}</span>
          </li>
        ))}
      </ol>
      {alone && <p>{COPY.none.text}</p>}
      {locked && (
        <p>
          <b>{COPY.locked.title}</b>
          <br />
          {COPY.locked.text}
        </p>
      )}
      {!alone && !locked && next && (
        <p>
          <span>ต่อไป </span>
          {next.next}
        </p>
      )}
      {place && !locked && <p className={s.soft}>{COPY.chat}</p>}
      <details>
        <summary>พาร์ตเนอร์คือใคร</summary>
        <p>{COPY.means}</p>
      </details>
    </section>
  );
}
