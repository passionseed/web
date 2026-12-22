import { rocketColors } from "@/lib/shift-high/rocket";
import type { Sky } from "@/lib/shift-high/sky";
import { CHIP_H, CHIP_W, layoutStationShips, type ShipSpot, TAG_MAX, type TeamShip } from "@/lib/shift-high/teamShips";

import s from "./sky.module.css";
import { holePoint } from "./SkyShip";
import { width } from "./text";

/** How far left of the black hole's middle the tags stop, so its tag "ติดอยู่ที่หลุมดำ" stays clear. */
const HOLE_CLEAR = 72;

/**
 * A small flat rocket in a team's colours, nose to the right, about 18 units long. Flat fills on
 * purpose: up to 30 of these on a phone, so no gradients or filters (the full Rocket has both).
 */
function MiniShip({ seed }: { seed: number }) {
  const c = rocketColors(seed);
  return (
    <g aria-hidden="true">
      <path d="M-3 -2.6 L-7 -6.4 L-9.4 -6.4 L-7.4 -2.6 Z M-3 2.6 L-7 6.4 L-9.4 6.4 L-7.4 2.6 Z" fill={c.accent} />
      <path d="M9 0 C5.6 -2.3 1.6 -3 -3 -3 L-8 -2.6 L-8 2.6 L-3 3 C1.6 3 5.6 2.3 9 0 Z" fill={c.hull[0]} stroke={c.hull[2]} strokeWidth={0.6} />
      <circle cx={3.2} cy={-0.5} r={1.4} fill={c.glass[0]} />
      <path d="M-8 -1.6 L-10.8 0 L-8 1.6 Z" fill={c.heat[0]} />
    </g>
  );
}

const cut = (name: string) => (width(name) > TAG_MAX ? `${[...name].slice(0, TAG_MAX).join("")}…` : name);

function Spot({ spot, station }: { spot: ShipSpot; station: number }) {
  if (spot.kind === "more") {
    return (
      <g role="img" aria-label={`อีก ${spot.count} ทีมอยู่สถานี ${station}`} transform={`translate(${spot.x} ${spot.y})`}>
        <rect className={s.teamTag} width={CHIP_W} height={CHIP_H} rx={CHIP_H / 2} />
        <text className={s.teamMore} x={CHIP_W / 2} y={12.5} textAnchor="middle">
          {`+${spot.count} ทีม`}
        </text>
      </g>
    );
  }
  const { ship } = spot;
  return (
    <g role="img" aria-label={`ยานทีม ${ship.name} อยู่สถานี ${station}`} transform={`translate(${spot.x} ${spot.y})`}>
      <rect className={s.teamTag} width={CHIP_W} height={CHIP_H} rx={CHIP_H / 2} />
      <g transform={`translate(13 ${CHIP_H / 2}) rotate(-20)`}>
        <MiniShip seed={ship.shipSeed} />
      </g>
      <text className={s.teamName} x={26} y={12.6}>
        {cut(ship.name)}
      </text>
    </g>
  );
}

/**
 * Every other team's ship (Big, 21 Dec): a small tag with its rocket and name in rows above its
 * station's name, right of the planet. The viewer's own team is not in `ships`; its docked ship
 * (SkyDock) is the big one. Only on the journey sky, where nothing else sits there.
 * `holeAt` is the viewer's own station while its ship is in the black hole: the station below
 * keeps its tags left of the hole.
 */
export function OtherShips({ sky, ships, holeAt }: { sky: Sky; ships: readonly TeamShip[]; holeAt: number | null }) {
  if (ships.length === 0) return null;
  const home = holeAt === null ? undefined : sky.planets.find((p) => p.n === holeAt);
  const hole = home ? holePoint(sky, home) : null;
  return (
    <g className={s.teams}>
      {sky.planets.map((p) => {
        const here = ships.filter((ship) => ship.station === p.n);
        if (here.length === 0) return null;
        const byHole = Boolean(hole && home && p.n === home.n + 1);
        return (
          <g key={p.n} data-teams={p.n}>
            {layoutStationShips(p.label, here, byHole && hole ? { right: hole.x - HOLE_CLEAR, maxRows: 2 } : { right: sky.w - 6 }).map((spot) => (
              <Spot key={spot.kind === "ship" ? spot.ship.id : "more"} spot={spot} station={p.n} />
            ))}
          </g>
        );
      })}
    </g>
  );
}
