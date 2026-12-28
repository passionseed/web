"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { FIRST_LOOP, planetOf } from "@/lib/content/shift-high/voyage";
import { finished, isGuided, loopNumber, openLoop, type Voyage } from "@/lib/shift-high/voyage";
import { comeBack, placeName, takeOff, type Trip } from "@/lib/shift-high/voyageFlight";
import { MAP_HEIGHT, MAP_HOLE, MAP_PLANETS, pathOf, type Point, type Way, wayOf } from "@/lib/shift-high/voyageMap";
import { nameSpots, sideOf } from "@/lib/shift-high/voyageNames";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { goalOf, HOLE_SRC, nearSrc, planetSrc, spinSrc, stretchOf } from "@/lib/shift-high/voyageScene";

import { Flight } from "./Flight";
import v from "./map.module.css";
import { planetUse } from "./planetUse";
import { isStill } from "./still";
import { TeamRocket } from "./TeamRocket";
import { useVoyage } from "./VoyageProvider";

const NONE: readonly number[] = [];
const ALIGN = ["left", "center", "right"] as const;
/** Where the dots begin, in points of the route: in front of the ship. */
const NOSE = 12;
const at = ({ x, y }: Point, more: Record<string, string | number> = {}) => ({ "--x": x, "--y": y, ...more }) as CSSProperties;

/**
 * All seven planets from high above, and one clear way through them: where the team came from, where it is and where it
 * goes next. Where it has been is in full light, and the rest is a dark globe with a ring round it. The button flies
 * the way, right behind the rocket. Coming from the home sky the camera first pulls back.
 */
export function StarMap({ team }: { team: Voyage }) {
  const { cameFrom } = useVoyage();
  const first = isGuided(team) ? FIRST_LOOP.planets : NONE;
  const way = useMemo(() => wayOf(team, first), [team, first]);
  const { places, route, here, ship } = way;
  const names = useMemo(() => nameSpots(way, MAP_PLANETS.flatMap(({ n }) => (planetUse(team, n).count > 0 ? [n] : []))), [way, team]);
  const map = useRef<HTMLElement>(null);
  const [trip, setTrip] = useState<Trip | null>(() => {
    if (cameFrom !== VOYAGE_ROUTES.sky || isStill()) return null;
    return { kind: "out", over: team.stuck ? "hole" : (goalOf(team, first)[0] ?? finished(team).at(-1)?.planets.at(-1) ?? 1) };
  });
  // The way stops at each planet of a loop still to fly, or once at the end of the last one. That has a page of its own, so Back and a reload work.
  const stops = (takeOff(team, way, first) ?? comeBack(team, way)) !== null;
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
        {/* A link, so a tap works before the page's code has loaded. Not fetched ahead: on a slow phone the tap would wait for that first. */}
        {stops && (
          <Link href={VOYAGE_ROUTES.fly} prefetch={false} className={v.play}>
            <PlayLabel />
          </Link>
        )}
        {!stops && places.length > 1 && (
          <button type="button" className={v.play} onClick={() => setTrip({ kind: "tour", from: 0, to: places.length - 1 })}>
            <PlayLabel />
          </button>
        )}
      </header>
      <p className={v.route}>
        {routeLine(team, way)}
        <span>{flownLine(team)}</span>
      </p>
      <nav ref={map} className={v.map} aria-label="แผนที่ดาวทั้งหมด">
        <svg className={v.way} viewBox={`0 0 100 ${MAP_HEIGHT}`} aria-hidden="true">
          {here > 0 && <path d={pathOf(route, places[0].along, ship.along)} />}
          {here < places.length - 1 && <path d={pathOf(route, ship.along + NOSE, places[places.length - 1].along)} data-ahead="true" />}
        </svg>
        {MAP_PLANETS.map(({ n, x, y, radius }, i) => {
          const { now, ever, count } = planetUse(team, n);
          return (
            <Link key={n} href={VOYAGE_ROUTES.planet(n)} className={v.star} data-way={onWay.has(n) ? "true" : undefined} data-new={count > 0 ? undefined : "true"} style={at({ x, y }, { "--r": radius })}>
              <span className={v.globe}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={planetSrc(n, stretch)} alt="" width={320} height={320} data-ringed={n === 6 ? "true" : undefined} />
              </span>
              <span className={v.name} style={at(names[i], { "--across": names[i].across, "--down": names[i].down, textAlign: ALIGN[sideOf(names[i]) * 2] })}>
                {planetOf(n).name}
                {count > 0 && <small aria-hidden="true">{`${count} รอบ`}</small>}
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
          <TeamRocket idPrefix="voyage-map-rocket" />
        </span>
      </nav>
      {trip && <Flight way={way} trip={trip} stretch={stretch} frame={map} onDone={() => setTrip(null)} />}
    </>
  );
}

const PlayLabel = () => (
  <>
    <Play aria-hidden="true" />
    บินดูเส้นทาง
  </>
);

/** The way in words: "รอบที่ 4: คนจริงลอง → กลับมาใช้ไหม". DRAFT */
function routeLine(team: Voyage, { places }: Way): string {
  const names = places.map(({ at: place }) => placeName(place, (n) => planetOf(n).name)).filter(Boolean);
  if (team.stuck || names.length === 0) return names.join(" → ") || "ยังไม่ได้เลือกดาวรอบนี้";
  const loop = openLoop(team) || isGuided(team) ? loopNumber(team) : finished(team).length;
  return `รอบที่ ${loop}: ${names.join(" → ")}`;
}

/** How far the team has come. Never "5 of 7": planets are not a list to finish. DRAFT */
function flownLine(team: Voyage): string {
  const loops = finished(team);
  if (loops.length === 0) return openLoop(team) ? "กำลังบินรอบแรก" : "ยังไม่ได้ออกบิน";
  return `บินครบ ${loops.length} รอบ · ไปมาแล้ว ${new Set(loops.flatMap(({ planets }) => planets)).size} ดาว`;
}
