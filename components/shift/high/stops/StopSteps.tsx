import { Handshake, UserRound } from "lucide-react";

import type { Stop, Way } from "@/lib/content/shift-high/stops";

import s from "./steps.module.css";

const ICONS = { direct: UserRound, door: Handshake };

/** The way the team picked. Undefined where the stop has only one way, or before the team has picked. */
export const wayOf = (stop: Stop, id: Way["id"] | undefined): Way | undefined => stop.ways?.find((way) => way.id === id);

/** A stop in three short lines: its own, or those of the way the team picked. The full checks stay behind a tap. */
export function StopSteps({ stop, way }: { stop: Stop; way?: Way }) {
  return (
    <>
      <ol className={s.steps}>
        {(way ?? stop).steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {way?.mind && <p className={s.mind}>{way.mind}</p>}
    </>
  );
}

/** Who to start with. Both ways end at the same people. */
export function PickWay({ ways, onPick }: { ways: readonly Way[]; onPick: (id: Way["id"]) => void }) {
  return (
    <section className={s.pick} aria-labelledby="pick-way">
      <h3 id="pick-way">เริ่มจากใครดี</h3>
      {ways.map(({ id, label, like }) => {
        const Icon = ICONS[id];
        return (
          <button key={id} type="button" onClick={() => onPick(id)}>
            <Icon aria-hidden="true" />
            <span>
              {label}
              <small>{like}</small>
            </span>
          </button>
        );
      })}
    </section>
  );
}

/** The way back to the choice. */
export function ChangeWay({ onChange }: { onChange: () => void }) {
  return (
    <button type="button" className={s.change} onClick={onChange}>
      เปลี่ยนคนที่จะเริ่ม
    </button>
  );
}
