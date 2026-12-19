import type { KeyboardEvent } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { BELTS, SKILLS, STATIONS, skillById } from "@/lib/content/shift-high";
import { homeStation, layoutSky, MOON_R, ringArcs, type Sky, SKY_W, ZONES } from "@/lib/shift-high/sky";

import { SkillGlyphShape } from "./glyphs";
import s from "./sky.module.css";

/** The whole sky with every skill as a moon, and the journey alone (sun, planets, belts). */
export const SKY_FULL = layoutSky(STATIONS, SKILLS);
export const SKY_JOURNEY = layoutSky(STATIONS, SKILLS, { moons: false });
export const STATION_BY_N = new Map(STATIONS.map((st) => [st.n, st]));
export const stationKey = (n: number) => `s${n}`;
export const beltKey = (n: number) => `b${n}`;

/** Where a station, a skill or a belt sits in a sky, for scrolling to it. */
export function pointOf(sky: Sky, id: string): { x: number; y: number } | undefined {
  const moon = sky.moons.find((m) => m.id === id);
  if (moon) return moon;
  const n = Number(id.slice(1));
  if (id.startsWith("b")) {
    const belt = sky.belts.find((b) => b.n === n);
    return belt && { x: SKY_W / 2, y: belt.y + belt.h / 2 };
  }
  if (id.startsWith("s")) return sky.planets.find((p) => p.n === n);
  // A skill tapped while the journey is drawn alone: its home planet stands in for it.
  const home = skillById(id);
  return home && sky.planets.find((p) => p.n === homeStation(home));
}

/**
 * What lights up with a selection, without drawing any lines: a station lights the skills it trains,
 * and a skill lights every station that trains it.
 */
export const NEIGHBOURS = (() => {
  const map = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    if (!map.has(a)) map.set(a, new Set([a]));
    map.get(a)!.add(b);
  };
  for (const st of STATIONS) add(stationKey(st.n), stationKey(st.n));
  for (const skill of SKILLS) {
    add(skill.id, skill.id);
    for (const n of skill.stations) {
      add(skill.id, stationKey(n));
      add(stationKey(n), skill.id);
    }
  }
  return map;
})();

const SHIP_ID = "sh-ship-art";
/** The ship's drawn width in sky units; its art is 280 by 80. */
const SHIP_W = 92;

/**
 * Each planet is the first screen's planet (dark body, a bright rim, a thin peach edge, a white band
 * of atmosphere), with the rim in its zone's colour: one colour of the rocket's rainbow per zone.
 */
const ZONE_INK: Record<number, { deep: string; rim: string; bright: string; edge: string }> = {
  1: { deep: "#6d1638", rim: "#e00030", bright: "#f5132f", edge: "#f88a72" },
  2: { deep: "#6b2a12", rim: "#ee6400", bright: "#ff8a1f", edge: "#ffc78a" },
  3: { deep: "#5c1450", rim: "#d4148a", bright: "#f03aa6", edge: "#f9a3d0" },
  4: { deep: "#2f1a6b", rim: "#6a3df0", bright: "#8b5cff", edge: "#c3b0ff" },
};
/** How far the blue air reaches past a planet, as a multiple of its radius. */
const AIR = 1.3;

/**
 * Drawn once per page, in an SVG that takes no room: the rocket and the planets' paint.
 * Paint inside a hidden SVG does not draw, so it lives here and the sky points at it.
 */
export function SkyDefs() {
  return (
    <svg className={s.defs} width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <Rocket id={SHIP_ID} className={s.shipArt} />
        <radialGradient id="sh-air">
          <stop offset={1 / AIR} stopColor="#5b82f0" />
          <stop offset={1.08 / AIR} stopColor="#1f4ef4" stopOpacity="0.9" />
          <stop offset={1.2 / AIR} stopColor="#0a34f2" stopOpacity="0.55" />
          <stop offset="1" stopColor="#061fc8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sh-sun">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#fff6d6" />
          <stop offset="0.78" stopColor="#ffe94d" />
          <stop offset="0.93" stopColor="#ff9a3d" />
          <stop offset="1" stopColor="#ff3d5a" />
        </radialGradient>
        {ZONES.map((z) => {
          const ink = ZONE_INK[z.n];
          return (
            <radialGradient key={z.n} id={`sh-planet-${z.n}`}>
              <stop offset="0" stopColor="#0a151d" />
              <stop offset="0.5" stopColor="#0d1b24" />
              <stop offset="0.6" stopColor="#17222f" />
              <stop offset="0.68" stopColor={ink.deep} />
              <stop offset="0.76" stopColor={ink.rim} />
              <stop offset="0.83" stopColor={ink.bright} />
              <stop offset="0.86" stopColor={ink.edge} />
              <stop offset="0.885" stopColor="#e6cdb9" />
              <stop offset="0.91" stopColor="#d4d6e2" />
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

/** Thai vowels and tone marks that sit above or below a letter and take no width. */
const NO_WIDTH = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g;
const width = (text: string) => text.replace(NO_WIDTH, "").length;

/** Breaks a line at its spaces so no part is wider than `max` letters. SVG text does not wrap by itself. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && width(last) + 1 + width(word) <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Rocks of one belt: the same every time, thick along its two edges and thin where the words are. */
function rocks(belt: { n: number; y: number; h: number }) {
  return Array.from({ length: 46 }, (_, k) => {
    const seed = k * 7 + belt.n * 13;
    const edge = k % 3 === 0 ? 0.5 : k % 2 ? 0.08 : 0.92;
    const spread = k % 3 === 0 ? 0.8 : 0.2;
    return {
      x: (seed * 53) % SKY_W,
      y: belt.y + belt.h * (edge + (((seed * 29) % 100) / 100 - 0.5) * spread),
      rx: 2 + ((seed * 17) % 5),
      ry: 1.5 + ((seed * 11) % 4),
      turn: (seed * 37) % 180,
      // The few rocks among the words stay faint so the words read.
      alpha: k % 3 === 0 ? 0.16 : 0.3 + ((seed * 7) % 4) / 10,
    };
  });
}

type Props = {
  sky: Sky;
  levels: Map<string, number>;
  ship: number | null;
  selected: string | null;
  /** What the sun is called: the team's project. */
  sunName: string;
  onSelect: (id: string) => void;
};

/** Everything in the sky, in sky units: the sun, the route, belts, planets, the ship and the moons. */
export function SkyScene({ sky, levels, ship, selected, sunName, onSelect }: Props) {
  const lit = selected ? NEIGHBOURS.get(selected) : undefined;
  const isLit = (id: string) => Boolean(lit?.has(id));
  const shipPlanet = ship ? sky.planets.find((p) => p.n === ship) : undefined;
  const shipScale = SHIP_W / 280;
  const journeyOnly = sky.moons.length === 0;
  const moonCount = (n: number) => sky.moons.filter((moon) => moon.station === n).length;

  return (
    <>
      <path className={s.route} d={sky.route} />

      <g aria-hidden="true">
        <circle cx={sky.sun.x} cy={sky.sun.y} r={sky.sun.r} fill="url(#sh-sun)" />
      </g>
      <text className={s.sunName} x={sky.sun.x + sky.sun.r + 18} y={sky.sun.y + 7}>
        {sunName}
      </text>

      {sky.zones.map((z) => (
        <text key={z.n} className={s.zoneName} x={z.x} y={z.y}>
          {ZONES.find((zone) => zone.n === z.n)?.name}
        </text>
      ))}

      {sky.belts.map((b) => {
        const belt = BELTS.find((item) => item.n === b.n);
        if (!belt) return null;
        const id = beltKey(b.n);
        const why = wrapText(belt.why, 36);
        const gate = wrapText(`ข้ามได้เมื่อ ${belt.gate}`, 36);
        const top = b.y + b.h / 2 - ((why.length + gate.length) * 19 + 34) / 2;
        return (
          <g
            key={b.n}
            className={s.belt}
            role="button"
            tabIndex={0}
            aria-label={`แถบดาวเคราะห์น้อย: ${belt.question}`}
            data-id={id}
            data-sel={selected === id ? "true" : "false"}
            onClick={() => onSelect(id)}
            onKeyDown={onEnterOrSpace(() => onSelect(id))}
          >
            <rect className={s.hit} x={0} y={b.y} width={SKY_W} height={b.h} />
            {rocks(b).map((rock, k) => (
              <ellipse key={k} className={s.rock} cx={rock.x} cy={rock.y} rx={rock.rx} ry={rock.ry} opacity={rock.alpha} transform={`rotate(${rock.turn} ${rock.x} ${rock.y})`} />
            ))}
            <text className={s.beltAsk} x={SKY_W / 2} y={top + 18} textAnchor="middle">
              {belt.question}
            </text>
            {why.map((line, i) => (
              <text key={line} className={s.beltLine} x={SKY_W / 2} y={top + 44 + i * 19} textAnchor="middle">
                {line}
              </text>
            ))}
            {gate.map((line, i) => (
              <text key={line} className={s.beltGate} x={SKY_W / 2} y={top + 50 + (why.length + i) * 19} textAnchor="middle">
                {line}
              </text>
            ))}
          </g>
        );
      })}

      {sky.planets.map((p) => {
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
            onClick={() => onSelect(id)}
            onKeyDown={onEnterOrSpace(() => onSelect(id))}
          >
            {p.orbit > 0 && <circle className={s.orbit} cx={p.x} cy={p.y} r={p.orbit} />}
            <circle cx={p.x} cy={p.y} r={p.r * AIR} fill="url(#sh-air)" />
            <circle className={s.ring} cx={p.x} cy={p.y} r={p.r + 5} />
            <circle cx={p.x} cy={p.y} r={p.r} fill={`url(#sh-planet-${p.zone})`} />
            <circle className={s.node} cx={p.x} cy={p.y} r={15} />
            <text className={s.stationNum} x={p.x} y={p.y + 6} textAnchor="middle">
              {p.n}
            </text>
            <text className={s.stationName} x={p.label.x} y={moonCount(p.n) ? p.label.y : p.label.y + (journeyOnly ? -2 : 6)}>
              {st.question}
            </text>
            {journeyOnly && (
              <text className={s.stationSub} x={p.label.x} y={p.label.y + 19}>
                {`ฝึก ${st.skills.length} สกิล`}
              </text>
            )}
          </g>
        );
      })}

      {shipPlanet && (
        // Flying along the line, away from the sun, with its nose at the planet it has reached.
        <g className={s.ship} transform={`translate(${shipPlanet.x} ${shipPlanet.y - shipPlanet.r - 14}) rotate(90)`} aria-hidden>
          <use href={`#${SHIP_ID}`} x={-278 * shipScale} y={-40 * shipScale} width={SHIP_W} height={80 * shipScale} />
        </g>
      )}

      {sky.moons.map((p) => {
        const skill = skillById(p.id)!;
        const level = Math.min(levels.get(p.id) ?? 0, skill.levels.length);
        const trainable = ship !== null && skill.stations.includes(ship);
        const name = width(skill.name) > 15 ? wrapText(skill.name, Math.ceil(width(skill.name) / 2) + 2) : [skill.name];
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
            onClick={() => onSelect(p.id)}
            onKeyDown={onEnterOrSpace(() => onSelect(p.id))}
          >
            <rect className={s.hit} x={-23} y={-22} width={SKY_W - p.x + 15} height={44} rx={22} />
            <circle className={s.disc} r={MOON_R + 3} />
            {ringArcs(skill.levels.length, MOON_R).map((d, i) => (
              <path key={d} className={s.seg} d={d} data-state={i < level ? "on" : i === level && trainable ? "next" : "off"} />
            ))}
            <g transform="translate(-8.4 -8.4) scale(0.7)">
              <SkillGlyphShape id={p.id} />
            </g>
            {name.map((line, i) => (
              <text key={line} className={s.starName} x={MOON_R + 10} y={4.5 - (name.length - 1) * 8 + i * 16}>
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </>
  );
}
