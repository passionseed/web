import { memo } from "react";
import type { CSSProperties, KeyboardEvent } from "react";

import type { Belt } from "@/lib/content/shift-high";
import { beltField, LINE_X, shipPose, type Sky, SKY_W, type SkyBelt as BeltBox } from "@/lib/shift-high/sky";

import { BeltRock } from "./Bodies";
import s from "./sky.module.css";
import { width, wrapText } from "./text";

/**
 * Crossing a belt is a short flight through a field of debris, not a strip of wallpaper.
 *
 * Every rock has a depth. As the belt climbs the screen, a number --t goes from 0 to 1 (set by
 * SkyMap on this belt's own rocks, only while it is passing), and each rock is scaled about the field's centre by 1 / (1.03 - depth * t):
 * far rocks barely move, near ones swell and fly off past the screen's edges, as they would past a
 * camera. The field is thickest round the gate, a checkpoint ring on the route, and the gate's
 * words sit just below it on clear sky: no rock starts there, and the near rocks only start above
 * the gate or beside it, so they fly up and out, away from the words.
 *
 * Only transforms change. With less motion asked for, --t is never set and the field stays still.
 */

type Look = {
  /** Rocks far off, in the middle distance, and near: 60 at most, for phones. */
  count: [number, number, number];
  /** How wide and how tall the field is, from its centre. */
  reach: [number, number];
  /** How big its rocks are next to the asteroid belt's. */
  size: number;
  /** The whole field's strength: the Kuiper belt is the faintest. */
  alpha: number;
};

/** The asteroid belt is warm grey rock; the centaurs are few, dark and reddish; the Kuiper belt is the widest, pale and faint. */
const LOOK: Record<number, Look> = {
  1: { count: [30, 18, 12], reach: [190, 88], size: 1, alpha: 1 },
  2: { count: [16, 10, 8], reach: [185, 82], size: 1.15, alpha: 0.95 },
  3: { count: [34, 16, 10], reach: [215, 108], size: 0.8, alpha: 0.72 },
};

/** The three distances: how deep its rocks are (0 far, 1 at the camera), how big, and how bright. */
const PLANES = [
  { key: "far", depth: [0.04, 0.22], size: [2.5, 5], alpha: 0.45 },
  { key: "mid", depth: [0.3, 0.58], size: [5, 9], alpha: 0.85 },
  { key: "near", depth: [0.7, 0.97], size: [10, 17], alpha: 1 },
] as const;

/** Whole-number noise, so the server and the browser scatter the rocks identically. */
function noise(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

const round1 = (v: number) => Math.round(v * 10) / 10;

type Rock = { x: number; y: number; size: number; turn: number; variant: number; depth: number };

function scatter(belt: number, cx: number, cy: number, plane: number): Rock[] {
  const look = LOOK[belt] ?? LOOK[1];
  const { depth, size } = PLANES[plane];
  const next = noise(belt * 97 + plane * 31 + 7);
  const rocks: Rock[] = [];
  for (let tries = 0; rocks.length < look.count[plane] && tries < 400; tries++) {
    // Two throws added: most rocks land near the gate, few at the field's edges.
    const dx = (next() + next() - 1) * look.reach[0];
    const dy = (next() + next() - 1) * look.reach[1];
    const rock = { x: round1(cx + dx), y: round1(cy + dy), size: round1((size[0] + next() * (size[1] - size[0])) * look.size), turn: Math.round(next() * 360), variant: Math.floor(next() * 8), depth: Math.round((depth[0] + next() * (depth[1] - depth[0])) * 100) / 100 };
    // Not on the gate itself; and near rocks start above it or beside it, so they fly away from the words below.
    if (Math.abs(dx) < 44 && Math.abs(dy) < 26) continue;
    if (plane === 2 && ((dy > 6 && dx > -96) || Math.hypot(dx, dy) < 50)) continue;
    // Middle rocks grow too: below the gate they keep to the left, off the words.
    if (plane === 1 && dy > 14 && dx > -84) continue;
    // The words' own patch of sky stays clear.
    if (dy > look.reach[1] * 0.62 && dx > -70) continue;
    rocks.push(rock);
  }
  return rocks;
}

const onEnterOrSpace = (run: () => void) => (e: KeyboardEvent) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  run();
};

/** Where the ship's route crosses the height `y`, so the gate sits on it. */
function routeX(sky: Sky, y: number): number {
  let best = { x: LINE_X, gap: Infinity };
  for (let at = y - 300; at <= y + 300; at += 4) {
    const pose = shipPose(sky.planets, at);
    const gap = Math.abs(pose.y - y);
    if (gap < best.gap) best = { x: pose.x, gap };
  }
  return best.x;
}

/**
 * One plane of a belt's rocks. Memoised: the rocks never change, so a tap elsewhere costs nothing here.
 * The far plane is drawn still (it would move by a hair); the other two take --t from their group,
 * which SkyMap writes only while that belt is on its way past.
 */
const Rocks = memo(function Rocks({ n, cx, cy, plane }: { n: number; cx: number; cy: number; plane: number }) {
  const look = LOOK[n] ?? LOOK[1];
  const moves = plane > 0;
  return (
    <g aria-hidden="true" className={s.rocks} opacity={look.alpha * PLANES[plane].alpha} data-belt={moves ? n : undefined}>
      {scatter(n, cx, cy, plane).map((rock, k) => (
        <g
          key={k}
          style={
            moves
              ? // Scaled about the field's centre: the nearer the rock, the faster it grows and leaves.
                ({ transform: `translate(${cx}px, ${cy}px) scale(calc(1 / (1.03 - var(--t, 0.3) * ${rock.depth}))) translate(${-cx}px, ${-cy}px)` } as CSSProperties)
              : undefined
          }
        >
          <BeltRock belt={n as 1 | 2 | 3} x={rock.x} y={rock.y} size={rock.size} turn={rock.turn} variant={rock.variant} />
        </g>
      ))}
    </g>
  );
});

/** The far and middle rocks, the gate and its words. Drawn under the ship. */
export function SkyBelt({ sky, box, belt, selected, onSelect }: { sky: Sky; box: BeltBox; belt: Belt; selected: boolean; onSelect: () => void }) {
  const field = beltField(box);
  const gateX = routeX(sky, field.y);
  const textX = LINE_X + 40;
  const lines = wrapText(`ผ่านได้เมื่อ ${belt.gate}`, 30);
  // The question rides on the ring itself, as a label to tap: it starts at the ring's left lamp,
  // and is kept inside the sky.
  const tagW = Math.round(width(belt.question) * 8.6 + 50);
  const tagX = Math.round(Math.min(Math.max(10, gateX - 34), SKY_W - 10 - tagW));
  const tagY = field.y + 17;

  return (
    <g>
      <Rocks n={box.n} cx={field.x} cy={field.y} plane={0} />
      <Rocks n={box.n} cx={field.x} cy={field.y} plane={1} />
      <g
        className={s.belt}
        role="button"
        tabIndex={0}
        // The real belt's name is for screen readers only; on screen the belt is its question.
        aria-label={`ด่านก่อนข้าม${belt.place}: ${belt.question}`}
        data-id={`b${box.n}`}
        data-sel={selected ? "true" : "false"}
        onClick={onSelect}
        onKeyDown={onEnterOrSpace(onSelect)}
      >
        <rect className={s.hit} x={0} y={field.y - 30} width={sky.w} height={box.y + box.h - field.y + 30} />
        {/* the checkpoint: a ring seen at an angle, with a lamp at each end; the route goes through it */}
        <g transform={`translate(${gateX} ${field.y})`}>
          <path className={s.gateBack} fillRule="evenodd" d="M-30 0 a30 12 0 1 0 60 0 a30 12 0 1 0 -60 0 Z M-21 0 a21 7 0 1 0 42 0 a21 7 0 1 0 -42 0 Z" transform="translate(0 4)" />
          <path className={s.gateRing} fillRule="evenodd" d="M-30 0 a30 12 0 1 0 60 0 a30 12 0 1 0 -60 0 Z M-22 0 a22 7.5 0 1 0 44 0 a22 7.5 0 1 0 -44 0 Z" />
          <circle className={s.gateLamp} cx={-30} r={5} />
          <circle className={s.gateLamp} cx={30} r={5} />
        </g>
        <g className={s.gateTag} transform={`translate(${tagX} ${tagY})`}>
          <rect width={tagW} height={34} rx={17} />
          <text x={16} y={22.5}>
            {belt.question}
          </text>
          <path d={`M${tagW - 22} 12l5 5-5 5`} />
        </g>
        {lines.map((line, i) => (
          <text key={line} className={s.beltGate} x={textX} y={field.words + 26 + i * 19}>
            {line}
          </text>
        ))}
      </g>
    </g>
  );
}

/** The near rocks. Drawn over the ship, so it weaves between the two. */
export function SkyBeltFront({ box }: { box: BeltBox }) {
  const field = beltField(box);
  return <Rocks n={box.n} cx={field.x} cy={field.y} plane={2} />;
}

/**
 * The sun, seen from further and further out: wide and warm in the corner by Earth, small by
 * Jupiter, one bright star by Uranus, and past the Kuiper belt lost among the other stars.
 * Flat circles only, like the planets.
 */
export const SkySuns = memo(function SkySuns({ sky }: { sky: Sky }) {
  const SIZE: Record<number, number> = { 1: 62, 2: 20, 3: 6 };
  return (
    <g aria-hidden="true">
      {sky.zones.map((zone) => {
        const r = SIZE[zone.n];
        if (!r) return null;
        const x = zone.n === 1 ? sky.w - 34 : sky.w - 62;
        const y = zone.n === 1 ? zone.y - 34 : zone.y - 10;
        return (
          <g key={zone.n} transform={`translate(${x} ${y})`}>
            <circle r={r * 1.95} fill="#ffd34d" opacity={0.05} />
            <circle r={r * 1.55} fill="#ffd34d" opacity={0.1} />
            <circle r={r * 1.25} fill="#ffd34d" opacity={0.18} />
            {/* from far away it is a star: four flat points */}
            {zone.n === 3 && <path d={`M0 ${-r * 3.4} L ${r * 0.5} ${-r * 0.5} L ${r * 3.4} 0 L ${r * 0.5} ${r * 0.5} L 0 ${r * 3.4} L ${-r * 0.5} ${r * 0.5} L ${-r * 3.4} 0 L ${-r * 0.5} ${-r * 0.5} Z`} fill="#fff1b8" />}
            <circle r={r} fill="#ffd34d" />
            <circle r={r * 0.72} fill="#ffe58a" />
            <circle r={r * 0.42} fill="#fff6cf" />
          </g>
        );
      })}
    </g>
  );
});
