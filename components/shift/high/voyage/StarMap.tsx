"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { FIRST_LOOP, planetOf } from "@/lib/content/shift-high/voyage";
import { rocketColors } from "@/lib/shift-high/rocket";
import { finished, isGuided, loopNumber, openLoop, type Voyage } from "@/lib/shift-high/voyage";
import { comeBack, placeName, takeOff, type Trip } from "@/lib/shift-high/voyageFlight";
import { MAP_HEIGHT, MAP_HOLE, MAP_PLANETS, pathOf, type Point, type Way, wayOf } from "@/lib/shift-high/voyageMap";
import { nameSpots } from "@/lib/shift-high/voyageNames";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { goalOf, HOLE_SRC, nearSrc, planetSrc, spinSrc, stretchOf } from "@/lib/shift-high/voyageScene";

import { Flight } from "./Flight";
import v from "./map.module.css";
import { planetUse } from "./planetUse";
import { isStill } from "./still";
import { useVoyage } from "./VoyageProvider";

const NONE: readonly number[] = [];
/** Where the dots begin, in points of the route: in front of the ship. */
const NOSE = 14;
const at = ({ x, y }: Point, more: Record<string, string | number> = {}) => ({ "--x": x, "--y": y, ...more }) as CSSProperties;

/**
 * All seven planets from far off, and one clear way through them: where the team came from, where it is and where it
 * goes next. The button flies it, right behind the rocket. Coming from the home sky the camera first pulls back.
 */
export function StarMap({ team }: { team: Voyage }) {
  const { cameFrom } = useVoyage();
  const router = useRouter();
  const first = isGuided(team) ? FIRST_LOOP.planets : NONE;
  const way = useMemo(() => wayOf(team, first), [team, first]);
  const { places, route, here, ship } = way;
  const names = useMemo(() => nameSpots(way), [way]);
  const map = useRef<HTMLElement>(null);
  const [trip, setTrip] = useState<Trip | null>(() => {
    if (cameFrom !== VOYAGE_ROUTES.sky || isStill()) return null;
    return { kind: "out", over: team.stuck ? "hole" : (goalOf(team, first)[0] ?? finished(team).at(-1)?.planets.at(-1) ?? 1) };
  });
  // The way stops at each planet of a loop still to fly, or once at the end of the last one. That has a page of its own, so Back and a reload work.
  const stops = (takeOff(team, way, first) ?? comeBack(team, way)) !== null;
  const fly = () => (stops ? router.push(VOYAGE_ROUTES.fly) : setTrip({ kind: "tour", from: 0, to: places.length - 1 }));
  const stretch = stretchOf(finished(team).length);
  const onWay = new Set(places.map((place) => place.at));
  // The flight's own pictures, so it starts at once.
  useEffect(() => {
    if (isStill()) return;
    for (const { at: n } of places) if (typeof n === "number") for (const src of [nearSrc(n, stretch), spinSrc(n)]) new Image().src = src;
  }, [places, stretch]);
  return (
    <>
      <header className={v.head}>
        <h1 className={m.title}>ดาวทั้งหมด</h1>
        {(stops || places.length > 1) && (
          <button type="button" className={v.play} data-stops={stops ? "true" : undefined} onClick={fly}>
            <Play aria-hidden="true" />
            บินดูเส้นทาง
          </button>
        )}
      </header>
      <p className={v.route}>{routeLine(team, way)}</p>
      <nav ref={map} className={v.map} aria-label="แผนที่ดาวทั้งหมด">
        <svg className={v.way} viewBox={`0 0 100 ${MAP_HEIGHT}`} aria-hidden="true">
          {here > 0 && <path d={pathOf(route, places[0].along, ship.along)} />}
          {here < places.length - 1 && <path d={pathOf(route, ship.along + NOSE, places[places.length - 1].along)} data-ahead="true" />}
        </svg>
        {MAP_PLANETS.map(({ n, x, y, radius }, i) => {
          const { now, ever, used } = planetUse(team, n);
          return (
            <Link key={n} href={VOYAGE_ROUTES.planet(n)} className={v.star} data-way={onWay.has(n) ? "true" : undefined} data-dim={now || used || onWay.has(n) ? undefined : "true"} style={at({ x, y }, { "--r": radius })}>
              <span className={v.globe}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={planetSrc(n, stretch)} alt="" width={320} height={320} data-ringed={n === 6 ? "true" : undefined} />
              </span>
              <span className={v.name} style={at(names[i], { "--across": names[i].across, "--down": names[i].down })}>
                {planetOf(n).name}
                {/* In sight only in the list: here the way is the one thing to read. */}
                <span className="sr-only">{[now, ever].filter(Boolean).join(" ")}</span>
              </span>
            </Link>
          );
        })}
        {team.stuck && (
          <Link href={VOYAGE_ROUTES.hole} className={v.star} data-way="true" style={at(MAP_HOLE, { "--r": MAP_HOLE.radius })}>
            <span className={v.globe}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={v.hole} src={HOLE_SRC} alt="" />
            </span>
            <span className={v.name} style={at({ x: 0, y: MAP_HOLE.radius + 1.4 }, { "--across": 0.5, "--down": 0 })}>หลุมดำ</span>
          </Link>
        )}
        {places.map((place, i) => i !== here && <i key={i} className={v.stop} data-ahead={i > here ? "true" : undefined} style={at(place)} />)}
        <span className={v.ship} style={at(ship, { "--turn": `${ship.turn}deg` })} aria-hidden="true">
          <Rocket design={rocketColors(1234567)} idPrefix="voyage-map-rocket" />
        </span>
      </nav>
      {trip && <Flight way={way} trip={trip} stretch={stretch} frame={map} onDone={() => setTrip(null)} />}
    </>
  );
}

/** The way in words: "รอบที่ 4: คนจริงลอง → กลับมาใช้ไหม". DRAFT */
function routeLine(team: Voyage, { places }: Way): string {
  const names = places.map(({ at: place }) => placeName(place, (n) => planetOf(n).name)).filter(Boolean);
  if (team.stuck || names.length === 0) return names.join(" → ") || "ยังไม่ได้เลือกดาวรอบนี้";
  const loop = openLoop(team) || isGuided(team) ? loopNumber(team) : finished(team).length;
  return `รอบที่ ${loop}: ${names.join(" → ")}`;
}
