"use client";

import Link from "next/link";
import { type CSSProperties, useMemo } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { FIRST_LOOP, planetOf } from "@/lib/content/shift-high/voyage";
import { rocketColors } from "@/lib/shift-high/rocket";
import { isGuided, type Voyage } from "@/lib/shift-high/voyage";
import { MAP_HEIGHT, MAP_HOLE, MAP_PLANETS, mapOf, type Point } from "@/lib/shift-high/voyageMap";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { HOLE_SRC, planetSrc, stretchOf } from "@/lib/shift-high/voyageScene";

import v from "./map.module.css";
import { planetUse } from "./planetUse";

const at = ({ x, y }: Point, more: Record<string, string | number> = {}) => ({ "--x": x, "--y": y, ...more }) as CSSProperties;

/** How large the home map's world is, in the map's own measure, and the most a small planet is blown up to get there. */
const HOME_WORLD = 90;
const NEAR_MAX = 9;

/** All seven planets from far off, the way the team has flown and where it is now. Planets keep their places; the team moves. */
export function StarMap({ team }: { team: Voyage }) {
  const { stops, legs, ship, over } = useMemo(() => mapOf(team, isGuided(team) ? FIRST_LOOP.planets : []), [team]);
  const stretch = stretchOf(stops.length);
  return (
    <nav className={v.map} aria-label="แผนที่ดาวทั้งหมด" style={at(over, { "--near": Math.min(NEAR_MAX, HOME_WORLD / over.radius) })}>
      <svg className={v.way} viewBox={`0 0 100 ${MAP_HEIGHT}`} aria-hidden="true">
        {legs.map((leg, i) => (
          // The further back, the fainter.
          <path key={i} d={leg} opacity={0.35 + (0.5 * (i + 1)) / legs.length} />
        ))}
      </svg>
      {MAP_PLANETS.map(({ n, radius, side, ...spot }) => {
        const { now, ever, used } = planetUse(team, n);
        return (
          <Link key={n} href={VOYAGE_ROUTES.planet(n)} className={v.star} data-side={side} data-dim={now || used ? undefined : "true"} style={at(spot, { "--r": radius })}>
            <span className={v.globe}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={planetSrc(n, stretch)} alt="" width={320} height={320} data-ringed={n === 6 ? "true" : undefined} />
            </span>
            <span className={v.name}>
              {planetOf(n).name}
              {now && <small>{now}</small>}
              {/* Seven times "never used" would be noise, so there a dim planet with no words says it. */}
              <small className={used ? undefined : "sr-only"}>{ever}</small>
            </span>
          </Link>
        );
      })}
      {team.stuck && (
        <Link href={VOYAGE_ROUTES.hole} className={v.star} style={at(MAP_HOLE, { "--r": MAP_HOLE.radius })}>
          <span className={v.globe}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={v.hole} src={HOLE_SRC} alt="" />
          </span>
          <span className={v.name}>หลุมดำ</span>
        </Link>
      )}
      {stops.map((spot, i) => (
        <i key={i} className={v.stop} style={at(spot)} />
      ))}
      <span className={v.ship} style={at(ship, { "--turn": `${ship.turn}deg` })} aria-hidden="true">
        <Rocket design={rocketColors(1234567)} idPrefix="voyage-map-rocket" />
      </span>
    </nav>
  );
}
