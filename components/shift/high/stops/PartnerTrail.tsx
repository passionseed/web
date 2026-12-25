import { PARTNER_STEPS, type PartnerStep, type Place, STOPS_COPY } from "@/lib/content/shift-high/stops";

import s from "./partner.module.css";

const COPY = STOPS_COPY.partner;

type Props = {
  stop: number;
  place: Place | null;
  /** The stops whose step the team has said happened. */
  proven: readonly number[];
  /** Those a mentor has marked too. */
  confirmed: readonly number[];
};

/**
 * How close the team is to a real place that uses its product: the steps that have happened, and the next one. A team
 * nobody has said yes to sees what it does instead, never a row of empty steps. `place` is null until
 * the team has found one.
 */
export function PartnerTrail({ stop, place, proven, confirmed }: Props) {
  const alone = place === null && stop > 3;
  const made = (step: PartnerStep) => proven.includes(step.stop);
  const told = PARTNER_STEPS.filter((step) => made(step) && !confirmed.includes(step.stop) && (!alone || step.stop < 3));
  const whoSays = (step: PartnerStep) => {
    if (!made(step)) return "ยังไม่ถึง";
    return told.includes(step) ? "ทีมบอกว่าทำแล้ว" : "พี่ยืนยันแล้ว";
  };
  // Without a partner, the later steps are neither owed nor claimed.
  const steps = alone ? PARTNER_STEPS.filter((step) => step.stop < 3 && made(step)) : PARTNER_STEPS;
  const next = PARTNER_STEPS.find((step) => !made(step));
  const locked = place !== null && !place.checked;
  return (
    <section className={s.trail} aria-label={COPY.title}>
      <h2>{alone ? COPY.none.title : COPY.title}</h2>
      {place && <p className={s.place}>{place.name}</p>}
      <ol data-short={alone ? "true" : undefined}>
        {steps.map((step) => (
          <li key={step.stop} data-made={made(step) ? "true" : "false"} data-told={told.includes(step) ? "true" : undefined}>
            <i aria-hidden="true" />
            {step.label}
            <span className="sr-only">{` ${whoSays(step)}`}</span>
          </li>
        ))}
      </ol>
      {told.length > 0 && <p>{`${STOPS_COPY.says.team}ทำแล้ว: ${told.map((step) => step.label).join(", ")} · ${STOPS_COPY.says.waits}`}</p>}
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
