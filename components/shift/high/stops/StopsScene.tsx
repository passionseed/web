import type { KeyboardEvent } from "react";

import { Body, BodyDefs } from "@/components/shift/high/map/Bodies";
import sky from "@/components/shift/high/map/sky.module.css";
import { SkyDock } from "@/components/shift/high/map/SkyShip";
import { wrapText } from "@/components/shift/high/map/text";
import { GREEN_STOP, type Stop, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { bodyOf } from "@/lib/shift-high/bodies";
import { layoutSky } from "@/lib/shift-high/sky";
import { RECORD_LABEL, type StopView } from "@/lib/shift-high/stopView";

import s from "./stops.module.css";

/** The 7 stops on the first seven bodies of the live map, in one stretch with no belts. */
export const STOPS_SKY = layoutSky(
  STOPS.map((stop) => ({ n: stop.n, planet: 1, skills: [] })),
  [],
  { moons: false },
);

/** The widest a stop's line runs beside its planet before it breaks, in letters that take width. */
const LINE_MAX = 22;
const LINE_H = 22;

type StopState = "passed" | "here" | "ahead";

export function stopState(n: number, station: number): StopState {
  if (n < station) return "passed";
  return n === station ? "here" : "ahead";
}

/** What the map says about a stop. A stop whose day the team gave says who says so; any other says only what was recorded there. */
export function stopLabel(stop: Stop, { station, record, proven, confirmed }: Pick<StopView, "station" | "record" | "proven" | "confirmed">): string {
  if (stop.n === station) return "ทีมอยู่ตรงนี้";
  if (stop.n > station) return stop.ahead ?? "ยังไม่ถึง";
  if (!proven.includes(stop.n)) return RECORD_LABEL[record[stop.n] ?? "sent"];
  return confirmed.includes(stop.n) ? `${stop.done} พี่ยืนยัน` : `${STOPS_COPY.says.team}${stop.done}`;
}

type Props = {
  station: number;
  record: StopView["record"];
  green: boolean;
  /** The stops whose partner step has happened. */
  proven: readonly number[];
  /** Those a mentor has marked too. */
  confirmed: readonly number[];
  team: string;
  selected: number | null;
  onSelect: (n: number) => void;
};

/** The way through the 7 stops: each planet, its one line, what is recorded there, and the team's ship. */
export function StopsScene({ station, record, green, proven, confirmed, team, selected, onSelect }: Props) {
  const onKey = (n: number) => (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onSelect(n);
  };
  return (
    <>
      <BodyDefs />
      <path className={sky.route} d={STOPS_SKY.route} />
      {STOPS_SKY.planets.map((p) => {
        const stop = STOPS[p.n - 1];
        const body = bodyOf(p.n);
        const state = stopState(p.n, station);
        const earned = green && p.n === GREEN_STOP;
        const status = earned ? STOPS_COPY.green.earned : stopLabel(stop, { station, record, proven, confirmed });
        const lines = wrapText(stop.go, LINE_MAX);
        // The planet carries its number, so a stop ahead needs no words but its own.
        const said = state === "ahead" && !stop.ahead ? null : status;
        const top = p.label.y - (said ? 8 : -5) - ((lines.length - 1) * LINE_H) / 2;
        const badge = { x: p.x - p.r * 0.72 - 5, y: p.y + p.r * 0.72 + 5 };
        return (
          <g
            key={p.n}
            className={`${sky.station} ${s.stop}`}
            role="button"
            tabIndex={0}
            aria-label={`สถานี ${p.n} ${stop.go} ${status}`}
            data-focus={state === "here" ? "true" : undefined}
            data-sel={selected === p.n ? "true" : "false"}
            data-state={state}
            data-stop={p.n}
            data-green={earned ? "true" : undefined}
            onClick={() => onSelect(p.n)}
            onKeyDown={onKey(p.n)}
          >
            {/* The whole row takes the tap, words included. */}
            <rect className={sky.hit} x={0} y={p.y - Math.max(p.r, 36)} width={STOPS_SKY.w} height={Math.max(p.r, 36) * 2} />
            <circle className={sky.ring} cx={p.x} cy={p.y} r={p.r + 7} />
            <g className={sky.globe}>{body && <Body id={body.id} x={p.x} y={p.y} r={p.r} />}</g>
            <circle className={`${sky.node} ${s.node}`} cx={badge.x} cy={badge.y} r={12} />
            {/* The tick is a mentor's: the day is confirmed, or the work was looked at where there is no day. What only the team says keeps its number. */}
            {state === "passed" && (proven.includes(p.n) ? confirmed.includes(p.n) : record[p.n] === "seen") ? (
              <path className={s.tick} d={`M${badge.x - 5} ${badge.y + 0.5}l3.6 3.600 6.400-7`} />
            ) : (
              <text className={sky.stationNum} x={badge.x} y={badge.y + 5} textAnchor="middle">
                {p.n}
              </text>
            )}
            {lines.map((line, i) => (
              <text key={line} className={sky.stationName} x={p.label.x} y={top + i * LINE_H}>
                {line}
              </text>
            ))}
            {said && (
              <text className={`${sky.stationSub} ${s.status}`} x={p.label.x} y={top + lines.length * LINE_H + 1}>
                {said}
              </text>
            )}
          </g>
        );
      })}
      <SkyDock sky={STOPS_SKY} station={station} name={team} letter={9} />
    </>
  );
}
