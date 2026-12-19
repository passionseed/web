import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { SKILLS, STATIONS, skillById } from "@/lib/content/shift-high";
import { HIT_R, layoutSky, PLANETS, ringArcs, STAR_R } from "@/lib/shift-high/sky";

import { SkillGlyphShape } from "./glyphs";
import s from "./sky.module.css";

export const SKY = layoutSky(SKILLS, STATIONS);
export const STATION_AT = new Map(SKY.stations.map((p) => [p.n, p]));
export const STAR_AT = new Map(SKY.stars.map((p) => [p.id, p]));
export const STATION_BY_N = new Map(STATIONS.map((st) => [st.n, st]));
export const stationKey = (n: number) => `s${n}`;

/** Where a station or a skill star sits in the sky. */
export function pointOf(id: string) {
  return STAR_AT.get(id) ?? STATION_AT.get(Number(id.slice(1)));
}

/** Everything one hop away, so a tap on a station lights its skills and a tap on a skill lights its stations. */
export const NEIGHBOURS = (() => {
  const map = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    if (!map.has(a)) map.set(a, new Set([a]));
    map.get(a)!.add(b);
  };
  for (const st of SKY.stations) add(stationKey(st.n), stationKey(st.n));
  for (const star of SKY.stars) add(star.id, star.id);
  for (const l of SKY.links) {
    add(l.skill, stationKey(l.station));
    add(stationKey(l.station), l.skill);
  }
  for (const r of SKY.requires) {
    add(r.from, r.to);
    add(r.to, r.from);
  }
  return map;
})();

const SHIP_ID = "sh-ship-art";
/** The ship's drawn width in sky units; its art is 280 by 80. */
const SHIP_W = 92;

/**
 * Each planet is the first screen's planet (dark body, a bright rim, a thin peach edge, a white band
 * of atmosphere, then royal blue air), with the rim in one colour of the rocket's rainbow.
 */
const PLANET_INK: Record<number, { deep: string; rim: string; bright: string; edge: string }> = {
  1: { deep: "#6d1638", rim: "#e00030", bright: "#f5132f", edge: "#f88a72" },
  2: { deep: "#6b2a12", rim: "#ee6400", bright: "#ff8a1f", edge: "#ffc78a" },
  3: { deep: "#5c1450", rim: "#d4148a", bright: "#f03aa6", edge: "#f9a3d0" },
  4: { deep: "#2f1a6b", rim: "#6a3df0", bright: "#8b5cff", edge: "#c3b0ff" },
};
/** How far the blue air reaches past the planet, as a multiple of its radius. */
const AIR = 1.55;

/**
 * Drawn once per page, in an SVG that takes no room: the rocket and the planets' paint.
 * The two skies (wide and phone) point here, because paint inside a hidden SVG does not draw.
 */
export function SkyDefs() {
  return (
    <svg className={s.defs} width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <Rocket id={SHIP_ID} className={s.shipArt} />
        <radialGradient id="sh-air">
          <stop offset={1 / AIR} stopColor="#a9b9e6" />
          <stop offset={1.03 / AIR} stopColor="#5b82f0" />
          <stop offset={1.09 / AIR} stopColor="#1f4ef4" />
          <stop offset={1.2 / AIR} stopColor="#0a34f2" stopOpacity="0.85" />
          <stop offset={1.36 / AIR} stopColor="#061fc8" stopOpacity="0.45" />
          <stop offset="1" stopColor="#04148c" stopOpacity="0" />
        </radialGradient>
        {PLANETS.map((p) => {
          const ink = PLANET_INK[p.n];
          return (
            <radialGradient key={p.n} id={`sh-planet-${p.n}`}>
              <stop offset="0" stopColor="#0a151d" />
              <stop offset="0.48" stopColor="#0d1b24" />
              <stop offset="0.58" stopColor="#17222f" />
              <stop offset="0.66" stopColor={ink.deep} />
              <stop offset="0.74" stopColor={ink.rim} />
              <stop offset="0.82" stopColor={ink.bright} />
              <stop offset="0.85" stopColor={ink.edge} />
              <stop offset="0.875" stopColor="#e6cdb9" />
              <stop offset="0.9" stopColor="#d4d6e2" />
              <stop offset="1" stopColor="#cdd2e2" />
            </radialGradient>
          );
        })}
      </defs>
    </svg>
  );
}

/** The ship on its own, for use outside the sky (the "my ship" strip). */
export function ShipArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-30 0 280 80" aria-hidden="true">
      <use href={`#${SHIP_ID}`} x={-30} y={0} width={280} height={80} />
    </svg>
  );
}

const onEnterOrSpace = (run: () => void) => (e: KeyboardEvent) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  run();
};

type Props = {
  levels: Map<string, number>;
  ship: number | null;
  /** The station or skill whose links are lit: the one under the mouse, else the one selected. */
  active: string | null;
  selected: string | null;
  /** Size of a star's name, in sky units. */
  nameSize: number;
  onSelect: (id: string) => void;
  onHover?: (id: string | null) => (e: ReactPointerEvent) => void;
};

/** Everything in the sky, in sky units: planets, route, links, stations, the ship and the skill stars. */
export function SkyScene({ levels, ship, active, selected, nameSize, onSelect, onHover }: Props) {
  const lit = active ? NEIGHBOURS.get(active) : undefined;
  const isLit = (id: string) => Boolean(lit?.has(id));
  const shipPoint = ship ? STATION_AT.get(ship) : undefined;
  const shipScale = SHIP_W / 280;

  return (
    <>
      <g className={s.base}>
        {PLANETS.map((p) => (
          <g key={p.n}>
            <circle cx={p.cx} cy={p.cy} r={p.r * AIR} fill="url(#sh-air)" />
            <circle cx={p.cx} cy={p.cy} r={p.r} fill={`url(#sh-planet-${p.n})`} />
            <text className={s.planetName} x={p.cx} y={p.cy - p.r - 24} textAnchor="middle">
              <tspan className={s.planetNo}>{p.n}</tspan>
              <tspan dx={10}>{p.name}</tspan>
            </text>
          </g>
        ))}
        <path d={SKY.route} fill="none" stroke="#fff" strokeWidth={3} strokeDasharray="2 11" strokeLinecap="round" opacity={0.85} />
      </g>

      <g>
        {SKY.links.map((l) => {
          const a = STAR_AT.get(l.skill)!;
          const b = STATION_AT.get(l.station)!;
          const on = active === l.skill || active === stationKey(l.station);
          return <line key={`${l.skill}:${l.station}`} className={s.link} data-hl={on ? "true" : "false"} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
        })}
        {SKY.requires.map((r) => {
          const a = STAR_AT.get(r.from)!;
          const b = STAR_AT.get(r.to)!;
          const on = active === r.from || active === r.to;
          return <line key={`${r.from}>${r.to}`} className={s.link} data-kind="requires" data-hl={on ? "true" : "false"} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
        })}
      </g>

      {SKY.stations.map((p) => {
        const st = STATION_BY_N.get(p.n)!;
        const id = stationKey(p.n);
        return (
          <g
            key={p.n}
            className={s.station}
            role="button"
            tabIndex={0}
            aria-label={`สถานี ${p.n}: ${st.question}`}
            data-id={id}
            data-hl={isLit(id) ? "true" : "false"}
            data-sel={selected === id ? "true" : "false"}
            onKeyDown={onEnterOrSpace(() => onSelect(id))}
            onPointerEnter={onHover?.(id)}
            onPointerLeave={onHover?.(null)}
          >
            <circle className={s.hit} cx={p.x} cy={p.y} r={HIT_R} />
            <circle className={s.ring} cx={p.x} cy={p.y} r={30} />
            <circle className={s.node} cx={p.x} cy={p.y} r={24} />
            <text x={p.x} y={p.y + 8} textAnchor="middle">
              {p.n}
            </text>
          </g>
        );
      })}

      {shipPoint && (
        // Climbing to the upper right, as on the first screen, with its engines just above the station.
        <g className={s.ship} transform={`translate(${shipPoint.x + 6} ${shipPoint.y - 34}) rotate(-42)`} aria-hidden>
          <use href={`#${SHIP_ID}`} x={-70 * shipScale} y={-40 * shipScale} width={SHIP_W} height={80 * shipScale} />
        </g>
      )}

      {SKY.stars.map((p) => {
        const skill = skillById(p.id)!;
        const level = Math.min(levels.get(p.id) ?? 0, skill.levels.length);
        const trainable = ship !== null && skill.stations.includes(ship);
        return (
          <g
            key={p.id}
            className={s.star}
            transform={`translate(${p.x} ${p.y})`}
            role="button"
            tabIndex={0}
            aria-label={`${skill.name} เลเวล ${level} จาก ${skill.levels.length}`}
            data-id={p.id}
            data-hl={isLit(p.id) ? "true" : "false"}
            data-sel={selected === p.id ? "true" : "false"}
            data-has={level > 0 ? "true" : "false"}
            data-max={level === skill.levels.length ? "true" : "false"}
            onKeyDown={onEnterOrSpace(() => onSelect(p.id))}
            onPointerEnter={onHover?.(p.id)}
            onPointerLeave={onHover?.(null)}
          >
            <circle className={s.hit} r={HIT_R} />
            <circle className={s.disc} r={STAR_R + 3} />
            <g className={s.in}>
              {ringArcs(skill.levels.length, STAR_R - 2).map((d, i) => (
                <path key={d} className={s.seg} d={d} data-state={i < level ? "on" : i === level && trainable ? "next" : "off"} />
              ))}
              <g transform="translate(-11.4 -11.4) scale(0.95)">
                <SkillGlyphShape id={p.id} />
              </g>
            </g>
            <text className={s.starName} y={STAR_R + 8 + nameSize} textAnchor="middle" style={{ fontSize: nameSize }}>
              {skill.name}
            </text>
          </g>
        );
      })}
    </>
  );
}
