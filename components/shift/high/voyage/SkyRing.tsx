import Link from "next/link";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { Body, BodyDefs } from "@/components/shift/high/map/Bodies";
import { PLANETS } from "@/lib/content/shift-high/voyage";
import { bodyOf } from "@/lib/shift-high/bodies";
import { rocketColors } from "@/lib/shift-high/rocket";
import { finished, glowOf, openLoop, usedIn, type Voyage } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import v from "./voyage.module.css";

const W = 390;
const H = 408;
const CENTRE = { x: W / 2, y: 190 };
const RING = { x: 134, y: 138 };
const R = 27;

/** The 7 planets on one ring, the first at the top. Rounded, so the server and the browser draw the same sky. */
const SPOTS = PLANETS.map(({ n }) => {
  const turn = -Math.PI / 2 + ((n - 1) * 2 * Math.PI) / PLANETS.length;
  return { n, x: Math.round(CENTRE.x + RING.x * Math.cos(turn)), y: Math.round(CENTRE.y + RING.y * Math.sin(turn)) };
});

/**
 * The team's sky. A loop is a ring, not a road: every planet is open, none comes first. A planet lights once a
 * finished loop used it, and gets brighter each time. The dashed ones are where this loop is going.
 */
export function SkyRing({ team, goal }: { team: Voyage; /** The planets of the loop being flown or about to be. */ goal: readonly number[] }) {
  const loops = finished(team).length;
  return (
    <div className={v.ring}>
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`ดาวทั้ง ${PLANETS.length} ดวง เปิดดูได้ทุกดวง`}>
        <BodyDefs />
        <ellipse className={v.orbit} cx={CENTRE.x} cy={CENTRE.y} rx={RING.x} ry={RING.y} />
        {SPOTS.map(({ n, x, y }) => {
          const planet = PLANETS[n - 1];
          const used = usedIn(team, n).length;
          const going = goal.includes(n);
          const said = [planet.name, used > 0 ? `ใช้แล้ว ${used} รอบ` : "ยังไม่เคยใช้", going && "อยู่ในรอบนี้"].filter(Boolean).join(" ");
          return (
            <Link key={n} href={VOYAGE_ROUTES.planet(n)} className={v.planet} data-glow={glowOf(team, n)} data-going={going ? "true" : undefined} aria-label={said}>
              {/* The words take the tap too. */}
              <rect x={x - 52} y={y - 38} width={104} height={98} fill="transparent" />
              <circle className={v.shine} cx={x} cy={y} r={R + 9} />
              <g className={v.globe}>
                <Body id={bodyOf(n)!.id} x={x} y={y} r={R} />
              </g>
              {going && <circle className={v.going} cx={x} cy={y} r={R + 8} />}
              <text className={v.name} x={x} y={y + R + 24} textAnchor="middle">
                {planet.name}
              </text>
              {used > 0 && (
                <text className={v.used} x={x + R - 2} y={y - R + 8} textAnchor="middle">
                  {used}
                </text>
              )}
            </Link>
          );
        })}
        {team.stuck ? <Hole /> : null}
        <text className={v.count} x={CENTRE.x} y={CENTRE.y + 50} textAnchor="middle">
          {countLine(team, loops)}
        </text>
      </svg>
      {/* It turns with every loop finished, so a new loop is a new heading. */}
      <Rocket key={loops} className={`${v.ship} ${team.stuck ? v.parked : ""}`} design={rocketColors(1234567)} idPrefix="voyage-rocket" />
    </div>
  );
}

/** DRAFT */
function countLine(team: Voyage, loops: number): string {
  if (team.stuck) return "จอดที่หลุมดำ";
  if (loops > 0) return `บินครบ ${loops} รอบ`;
  return openLoop(team) ? "กำลังบินรอบแรก" : "พร้อมบินรอบแรก";
}

function Hole() {
  return (
    <g aria-hidden="true">
      <ellipse className={v.disc} cx={CENTRE.x} cy={CENTRE.y - 14} rx={62} ry={20} transform={`rotate(-16 ${CENTRE.x} ${CENTRE.y - 14})`} />
      <circle className={v.core} cx={CENTRE.x} cy={CENTRE.y - 14} r={30} />
    </g>
  );
}
