import { memo } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import type { RocketColors } from "@/lib/shift-high/rocket";
import type { TeamShip } from "@/lib/shift-high/teamShips";
import { BELTS, SKILLS, STATIONS, skillById } from "@/lib/content/shift-high";
import { bodyOf } from "@/lib/shift-high/bodies";
import { REACH_TAG, skillReach } from "@/lib/shift-high/reach";
import { homeStation, layoutSky, MOON_R, ringArcs, type Sky, SKY_W, ZONES } from "@/lib/shift-high/sky";

import { Body, BodyDefs } from "./Bodies";
import { SkillGlyphShape } from "./glyphs";
import s from "./sky.module.css";
import { SkyBelt, SkyBeltFront, SkySuns } from "./SkyBelt";
import { SHIP_ART_ID } from "./shipArt";
import { OtherShips } from "./OtherShips";
import { SkyDock } from "./SkyShip";
import { width, wrapText } from "./text";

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


/**
 * The rocket, drawn once per page in an SVG that takes no room. The ship strip and the sky both
 * point at it, because its gradients have fixed ids.
 */
export function SkyDefs({ design }: { design?: RocketColors }) {
  return (
    <svg className={s.defs} width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <Rocket id={SHIP_ART_ID} className={s.shipArt} design={design} idPrefix="shr-sky" />
      </defs>
    </svg>
  );
}

/** The ship on its own, for use outside the sky (the "my ship" strip). */
export function ShipArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-30 0 280 80" aria-hidden="true">
      <use href={`#${SHIP_ART_ID}`} x={-30} y={0} width={280} height={80} />
    </svg>
  );
}

const NO_SHIPS: readonly TeamShip[] = [];

const onEnterOrSpace = (run: () => void) => (e: KeyboardEvent) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  run();
};

type Props = {
  sky: Sky;
  levels: Map<string, number>;
  ship: number | null;
  /** The team parked its ship in the black hole (หลุมดำ) beside its station. */
  danger?: boolean;
  /** The team's stage (see lib/shift-high/reach): only its core skills show their rings. */
  zone: number;
  selected: string | null;
  /** The tag on the team's docked ship: the project's name, "ยานของเรา", or the owner's ship on a shared sky. */
  here: string;
  /** Every other team's ship (name, station, colours only); drawn on the journey sky alone. */
  others?: readonly TeamShip[];
  onSelect: (id: string) => void;
  /** A mouse moved onto a station or one of its skills. */
  onFocus: (station: number) => void;
};

/** Everything in the sky, in sky units: the route, belts, the real bodies, the ship and the moons. */
/**
 * Which station is in focus is not a prop: SkyMap writes data-focus straight onto the elements
 * marked data-station here, so scrolling never re-renders the sky.
 */
export const SkyScene = memo(function SkyScene({ sky, levels, ship, danger = false, zone, selected, here, others = NO_SHIPS, onSelect, onFocus }: Props) {
  const lit = selected ? NEIGHBOURS.get(selected) : undefined;
  const isLit = (id: string) => Boolean(lit?.has(id));
  const journeyOnly = sky.moons.length === 0;
  const hover = (station: number) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") onFocus(station);
  };

  return (
    <>
      <BodyDefs />
      <path className={s.route} d={sky.route} />

      {sky.zones.map((z) => {
        const zone = ZONES.find((item) => item.n === z.n);
        return (
          <g key={z.n}>
            <text className={s.zoneName} x={z.x} y={z.y}>
              {zone?.name}
            </text>
            {/* An English name is explained the first time it is read. */}
            {zone?.gloss && (
              <text className={s.zoneGloss} x={z.x} y={z.y + 24}>
                {zone.gloss}
              </text>
            )}
          </g>
        );
      })}

      <SkySuns sky={sky} />

      {sky.belts.map((b) => {
        const belt = BELTS.find((item) => item.n === b.n);
        return belt ? <SkyBelt key={b.n} sky={sky} box={b} belt={belt} selected={selected === beltKey(b.n)} onSelect={() => onSelect(beltKey(b.n))} /> : null;
      })}

      {sky.planets.map((p) => {
        const st = STATION_BY_N.get(p.n)!;
        const body = bodyOf(p.n);
        const id = stationKey(p.n);
        const badge = p.r * 0.72 + 5;
        return (
          <g
            key={p.n}
            className={s.station}
            role="button"
            tabIndex={0}
            aria-label={`สถานี ${p.n} ${st.name}: ${st.question}`}
            data-id={id}
            data-station={p.n}
            style={{ transformOrigin: `${p.x}px ${p.y}px` }}
            onPointerEnter={hover(p.n)}
            data-hl={isLit(id) ? "true" : "false"}
            data-sel={selected === id ? "true" : "false"}
            onClick={() => onSelect(id)}
            onKeyDown={onEnterOrSpace(() => onSelect(id))}
          >
            {p.orbit > 0 && <circle className={s.orbit} cx={p.x} cy={p.y} r={p.orbit} />}
            <circle className={s.hit} cx={p.x} cy={p.y} r={p.r + 4} />
            <circle className={s.ring} cx={p.x} cy={p.y} r={p.r + 7} />
            <g className={s.globe}>{body && <Body id={body.id} x={p.x} y={p.y} r={p.r} />}</g>
            <circle className={s.node} cx={p.x - badge} cy={p.y + badge} r={12} />
            <text className={s.stationNum} x={p.x - badge} y={p.y + badge + 5} textAnchor="middle">
              {p.n}
            </text>
            <text className={s.stationName} x={p.label.x} y={journeyOnly ? p.label.y - 8 : p.label.y}>
              {st.name}
            </text>
            {journeyOnly && (
              <text className={s.stationSub} x={p.label.x} y={p.label.y + 19}>
                {st.question}
              </text>
            )}
          </g>
        );
      })}

      {journeyOnly && <OtherShips sky={sky} ships={others} holeAt={danger ? ship : null} />}
      <SkyDock sky={sky} station={ship} name={here} danger={danger} />
      {/* The near rocks. (The rocket flies in its own layer over the sky: see SkyShip.) */}
      {sky.belts.map((b) => (
        <SkyBeltFront key={b.n} box={b} />
      ))}

      {sky.moons.map((p) => {
        const skill = skillById(p.id)!;
        const level = Math.min(levels.get(p.id) ?? 0, skill.levels.length);
        const reach = skillReach(skill, zone, level);
        // Not open yet: the glyph alone, faint, and a quiet word after its name. No ring, no counter.
        const tag = reach === "open" ? null : REACH_TAG[reach];
        const name = width(skill.name) > 15 ? wrapText(skill.name, Math.ceil(width(skill.name) / 2) + 2) : [skill.name];
        return (
          <g
            key={p.id}
            className={s.star}
            transform={`translate(${p.x} ${p.y})`}
            role="button"
            tabIndex={0}
            aria-label={tag ? `${skill.name} ${tag}` : `${skill.name} เลเวล ${level} จาก ${skill.levels.length}`}
            data-id={p.id}
            data-station={p.station}
            data-hl={isLit(p.id) ? "true" : "false"}
            data-sel={selected === p.id ? "true" : "false"}
            onPointerEnter={hover(p.station)}
            data-has={level > 0 ? "true" : "false"}
            data-max={level === skill.levels.length ? "true" : "false"}
            data-shut={tag ? "true" : "false"}
            onClick={() => onSelect(p.id)}
            onKeyDown={onEnterOrSpace(() => onSelect(p.id))}
          >
            <rect className={s.hit} x={-23} y={-22} width={SKY_W - p.x + 15} height={44} rx={22} />
            <circle className={s.disc} r={MOON_R + 3} />
            {!tag &&
              ringArcs(skill.levels.length, MOON_R).map((d, i) => <path key={d} className={s.seg} d={d} data-state={i < level ? "on" : "off"} />)}
            <g className={s.glyph} transform="translate(-8.4 -8.4) scale(0.7)">
              <SkillGlyphShape id={p.id} />
            </g>
            {name.map((line, i) => (
              <text key={line} className={s.starName} x={MOON_R + 10} y={4.5 - (name.length - 1) * 8 + i * 16}>
                {line}
                {tag && i === name.length - 1 && (
                  <tspan className={s.starTag} dx={6}>
                    {tag}
                  </tspan>
                )}
              </text>
            ))}
          </g>
        );
      })}
    </>
  );
});
