import type { ReactNode } from "react";

import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { LAST_STATION } from "@/lib/shift-high/teams";

import s from "./team.module.css";

/** The team's rocket on its way to its station's planet, or to the black hole when it is parked there. */
export function Flight({ station, danger = false, children }: { station: number; danger?: boolean; children: ReactNode }) {
  return (
    <div className={s.flight}>
      <div className={s.planet} aria-hidden>
        {danger ? <span className={s.bigHole} /> : <PlanetIcon station={station} size={148} />}
      </div>
      {children}
    </div>
  );
}

function stopState(n: number, station: number, done: boolean): "passed" | "here" | "next" {
  if (done || n < station) return "passed";
  return n === station ? "here" : "next";
}

/** The 12 stations as one line: passed, here, still to come. */
export function Route({ station, done }: { station: number; done: boolean }) {
  return (
    <div className={s.route} role="img" aria-label={done ? "ผ่านครบ 12 สถานีแล้ว" : `สถานี ${station} จาก ${LAST_STATION}`}>
      {Array.from({ length: LAST_STATION }, (_, i) => i + 1).map((n) => (
        <span key={n} className={s.stop} data-at={stopState(n, station, done)} />
      ))}
    </div>
  );
}
