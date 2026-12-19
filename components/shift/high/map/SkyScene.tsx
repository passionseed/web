import type { KeyboardEvent } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { BELTS, SKILLS, STATIONS, skillById } from "@/lib/content/shift-high";
import { bodyOf } from "@/lib/shift-high/bodies";
import { homeStation, layoutSky, MOON_R, ringArcs, type Sky, SKY_W, ZONES } from "@/lib/shift-high/sky";

import { Body, BodyDefs } from "./Bodies";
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
 * The rocket, drawn once per page in an SVG that takes no room. The ship strip and the sky both
 * point at it, because its gradients have fixed ids.
 */
export function SkyDefs() {
  return (
    <svg className={s.defs} width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <Rocket id={SHIP_ID} className={s.shipArt} />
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

/** What each belt is made of: the rocky asteroid belt, the few icy centaurs, the Kuiper belt's countless ice. */
const BELT_LOOK: Record<number, { count: number; fill: string; dust: string; size: number; tails: boolean }> = {
  1: { count: 54, fill: "#b7a590", dust: "#c9a77a", size: 1, tails: false },
  2: { count: 20, fill: "#d2ecff", dust: "#7fb6e6", size: 1.15, tails: true },
  3: { count: 96, fill: "#dfe9ff", dust: "#9db4ff", size: 0.55, tails: false },
};

/** Rocks of one belt: the same every time, thick along its two edges and thin where the words are. */
function rocks(belt: { n: number; y: number; h: number }) {
  const look = BELT_LOOK[belt.n] ?? BELT_LOOK[1];
  return Array.from({ length: look.count }, (_, k) => {
    const seed = k * 7 + belt.n * 13;
    const middle = k % 4 === 0;
    const edge = middle ? 0.5 : k % 2 ? 0.07 : 0.93;
    return {
      x: (seed * 53) % SKY_W,
      y: belt.y + belt.h * (edge + (((seed * 29) % 100) / 100 - 0.5) * (middle ? 0.8 : 0.2)),
      rx: (2 + ((seed * 17) % 5)) * look.size,
      ry: (1.5 + ((seed * 11) % 4)) * look.size,
      turn: (seed * 37) % 180,
      // The few rocks among the words stay faint so the words read.
      alpha: middle ? 0.16 : 0.35 + ((seed * 7) % 5) / 10,
    };
  });
}

type Props = {
  sky: Sky;
  levels: Map<string, number>;
  ship: number | null;
  selected: string | null;
  onSelect: (id: string) => void;
};

/** Everything in the sky, in sky units: the route, belts, the real bodies, the ship and the moons. */
export function SkyScene({ sky, levels, ship, selected, onSelect }: Props) {
  const lit = selected ? NEIGHBOURS.get(selected) : undefined;
  const isLit = (id: string) => Boolean(lit?.has(id));
  const shipPlanet = ship ? sky.planets.find((p) => p.n === ship) : undefined;
  const shipScale = SHIP_W / 280;
  const journeyOnly = sky.moons.length === 0;

  return (
    <>
      <BodyDefs />
      <defs>
        {sky.belts.map((b) => (
          <linearGradient key={b.n} id={`sh-dust-${b.n}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={BELT_LOOK[b.n]?.dust} stopOpacity="0" />
            <stop offset="0.24" stopColor={BELT_LOOK[b.n]?.dust} stopOpacity="0.14" />
            <stop offset="0.5" stopColor={BELT_LOOK[b.n]?.dust} stopOpacity="0.06" />
            <stop offset="0.76" stopColor={BELT_LOOK[b.n]?.dust} stopOpacity="0.14" />
            <stop offset="1" stopColor={BELT_LOOK[b.n]?.dust} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>

      <path className={s.route} d={sky.route} />

      {sky.zones.map((z) => (
        <text key={z.n} className={s.zoneName} x={z.x} y={z.y}>
          {ZONES.find((zone) => zone.n === z.n)?.name}
        </text>
      ))}

      {sky.belts.map((b) => {
        const belt = BELTS.find((item) => item.n === b.n);
        if (!belt) return null;
        const id = beltKey(b.n);
        const look = BELT_LOOK[b.n] ?? BELT_LOOK[1];
        const lines = [
          ...wrapText(`${belt.place} · ${belt.placeEn}`, 40).map((text) => ({ text, kind: s.beltPlace, gap: 0 })),
          ...wrapText(belt.why, 36).map((text, i) => ({ text, kind: s.beltLine, gap: i ? 0 : 8 })),
          ...wrapText(`ข้ามได้เมื่อ ${belt.gate}`, 36).map((text, i) => ({ text, kind: s.beltGate, gap: i ? 0 : 6 })),
        ];
        const height = 22 + lines.reduce((sum, line) => sum + 19 + line.gap, 0);
        let y = b.y + b.h / 2 - height / 2 + 18;
        return (
          <g
            key={b.n}
            className={s.belt}
            role="button"
            tabIndex={0}
            aria-label={`${belt.place}: ${belt.question}`}
            data-id={id}
            data-sel={selected === id ? "true" : "false"}
            onClick={() => onSelect(id)}
            onKeyDown={onEnterOrSpace(() => onSelect(id))}
          >
            <rect x={-SKY_W * 2} y={b.y - 30} width={SKY_W * 5} height={b.h + 60} fill={`url(#sh-dust-${b.n})`} />
            <rect className={s.hit} x={0} y={b.y} width={SKY_W} height={b.h} />
            {rocks(b).map((rock, k) => (
              <g key={k} opacity={rock.alpha} transform={`rotate(${rock.turn} ${rock.x} ${rock.y})`}>
                {look.tails && <path d={`M${rock.x} ${rock.y - rock.ry * 0.6} l ${-rock.rx * 7} ${rock.ry * 0.6} l ${rock.rx * 7} ${rock.ry * 0.6} Z`} fill={look.fill} opacity={0.35} />}
                <ellipse cx={rock.x} cy={rock.y} rx={rock.rx} ry={rock.ry} fill={look.fill} />
              </g>
            ))}
            <text className={s.beltAsk} x={SKY_W / 2} y={y} textAnchor="middle">
              {belt.question}
            </text>
            {lines.map((line) => {
              y += 19 + line.gap;
              return (
                <text key={line.text} className={line.kind} x={SKY_W / 2} y={y + 3} textAnchor="middle">
                  {line.text}
                </text>
              );
            })}
          </g>
        );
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
            aria-label={`สถานี ${p.n}: ${st.question}${body ? ` (${body.name})` : ""}`}
            data-id={id}
            data-hl={isLit(id) ? "true" : "false"}
            data-sel={selected === id ? "true" : "false"}
            onClick={() => onSelect(id)}
            onKeyDown={onEnterOrSpace(() => onSelect(id))}
          >
            {p.orbit > 0 && <circle className={s.orbit} cx={p.x} cy={p.y} r={p.orbit} />}
            <circle className={s.hit} cx={p.x} cy={p.y} r={p.r + 4} />
            <circle className={s.ring} cx={p.x} cy={p.y} r={p.r + 6} />
            {body && <Body id={body.id} x={p.x} y={p.y} r={p.r} />}
            <circle className={s.node} cx={p.x - badge} cy={p.y + badge} r={12} />
            <text className={s.stationNum} x={p.x - badge} y={p.y + badge + 5} textAnchor="middle">
              {p.n}
            </text>
            <text className={s.stationName} x={p.label.x} y={p.label.y}>
              {st.question}
            </text>
            {body &&
              wrapText(`${body.name} · ${body.nameEn}`, 30).map((line, i) => (
                <text key={line} className={s.stationSub} x={p.label.x} y={p.label.y + 18 + i * 16}>
                  {line}
                </text>
              ))}
            {journeyOnly && (
              <text className={s.stationSub} x={p.label.x} y={p.label.y + 18 + 16 * wrapText(`${body?.name} · ${body?.nameEn}`, 30).length}>
                {`ฝึก ${st.skills.length} สกิล`}
              </text>
            )}
          </g>
        );
      })}

      {shipPlanet && (
        // Flying along the line, away from Earth, with its nose at the body it has reached.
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
