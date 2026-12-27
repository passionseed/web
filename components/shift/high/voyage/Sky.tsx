"use client";

import Link from "next/link";
import { type CSSProperties, useLayoutEffect, useState } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { planetOf } from "@/lib/content/shift-high/voyage";
import { rocketColors } from "@/lib/shift-high/rocket";
import { finished, usedIn, type Voyage } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { HOLE_SRC, planetSrc, sceneOf, type Spot, stretchOf, worldSrc } from "@/lib/shift-high/voyageScene";

import { Planet } from "./Planet";
import v from "./sky.module.css";
import { useVoyage } from "./VoyageProvider";

const at = ({ x, y }: Spot, more: Record<string, string | number> = {}) => ({ left: `${x}%`, top: `${y}%`, ...more }) as CSSProperties;

/**
 * The team's sky: one huge world below, the loop's other planets near, the rest far away, and a small ship between
 * them. After a finished loop the camera moves deeper, once, slowly; the way flown stays as a thin line.
 */
export function Sky({ team, goal }: { team: Voyage; goal: readonly number[] }) {
  const loops = finished(team).length;
  const stretch = stretchOf(loops);
  const scene = sceneOf(team, goal);
  const { cameFrom } = useVoyage();
  // After a flight the camera is already there.
  const arriving = useArrival(team.id, loops) && cameFrom !== VOYAGE_ROUTES.fly;
  return (
    <div className={v.sky} data-arriving={arriving ? "true" : undefined}>
      <div className={v.above}>
        {scene.far.map(({ n, size, used, ...spot }) => (
          // Too far to tap or name. They are in the list of all planets.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={n} className={v.far} data-used={used ? "true" : undefined} src={planetSrc(n, stretch)} alt="" width={size} height={size} style={at(spot)} />
        ))}
        {scene.path && (
          <svg className={v.path} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={scene.path} vectorEffect="non-scaling-stroke" />
          </svg>
        )}
        {scene.trail.map((spot, i) => (
          <i key={i} className={v.stop} style={at(spot)} />
        ))}
        {scene.near.map(({ n, size, ...spot }) => (
          <Link key={n} href={VOYAGE_ROUTES.planet(n)} className={v.near} style={at(spot, { "--size": `${size}px` })}>
            <Planet n={n} size={size} stretch={stretch} />
            <PlanetName team={team} n={n} />
          </Link>
        ))}
        <span className={v.ship} style={at(scene.ship, { "--turn": `${scene.ship.turn}deg` })} aria-hidden="true">
          <Rocket design={rocketColors(1234567)} idPrefix="voyage-rocket" />
        </span>
      </div>
      {scene.giant === null ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={v.hole} src={HOLE_SRC} alt="" />
      ) : (
        <Link href={VOYAGE_ROUTES.planet(scene.giant)} className={v.world} data-lean={scene.lean}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={worldSrc(scene.giant, stretch)} alt="" width={960} height={507} />
          <PlanetName team={team} n={scene.giant} />
        </Link>
      )}
    </div>
  );
}

/** DRAFT */
function PlanetName({ team, n }: { team: Voyage; n: number }) {
  const used = usedIn(team, n).length;
  return (
    <span className={v.name}>
      {planetOf(n).name}
      {used > 0 && <small>{`ใช้แล้ว ${used} รอบ`}</small>}
    </span>
  );
}

const SEEN_KEY = "shift-high:voyage-seen";

/** True the first time a team's sky opens after another finished loop. Coming back later, the camera is already there. Give the sky a `key`, so each loop starts afresh. */
function useArrival(id: string, loops: number): boolean {
  const [arriving, setArriving] = useState(false);
  useLayoutEffect(() => {
    try {
      const seen = JSON.parse(window.sessionStorage.getItem(SEEN_KEY) ?? "{}") as Record<string, number>;
      if (seen[id] !== loops) setArriving(true);
      window.sessionStorage.setItem(SEEN_KEY, JSON.stringify({ ...seen, [id]: loops }));
    } catch {}
  }, [id, loops]);
  return arriving;
}
