"use client";

import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "framer-motion";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { RFW_PROCESS } from "../journey";
import { BODY_FONT } from "../parts";
import { CHECK_RUNS, checkState, type CheckState } from "./checks";
import {
  ALT_AT,
  ALT_KM,
  END_S,
  FLIGHT_EVENTS,
  SPEED_AT,
  SPEED_KMH,
  metAt,
  mmss,
} from "./LaunchHud";
import { PSEED_OUTFIT_SHEET, type PSeedOutfitId } from "./pseedOutfits";
import { MISSION_SCREEN, RECT_CLASS, rectVars } from "./sceneRects";

/**
 * Shot 5, "Prepare for launch": the rocket canvas becomes the main wall screen
 * of a dark mission control room, lit only by its screens. MissionControlBack
 * sits behind the canvas (wall, ceiling, four wall screens with this flight's
 * telemetry, the main screen's bezel); MissionControlFront sits in front of it
 * (P'Seed flight controllers at the far desk, and five console screens, one
 * per "prepare for launch" item).
 *
 * `reveal` runs 0..1: at 0 nothing shows, at 1 the room is in place. The
 * parent should have the canvas inside MISSION_SCREEN by about 0.6, when the
 * bezel starts to fade in. `progress` is the launch's scroll progress p: the
 * wall screens read the same Apollo 11 tables as the launch HUD.
 */

const INK = "#03040b";
const CREAM = "#faf8f4";
const GOLD = EL.flameCore;
const CYAN = EL.toxicCyan;
const FLAME = EL.flame;

// ---------------------------------------------------------------------------
// P'Seed, the mascot (public/brand/pseed). Frames come from the kit's sheets
// (the host, or a seed in an outfit: ./pseedOutfits), never redrawn; the art
// is a 32-pixel grid, so it only ever shows at whole steps of it (32, 64, 96,
// 128 px) with pixelated scaling, the light overlay's mask included.

const FRAME_INDEX = { idle: 0, talk: 1, blink: 2, flick: 3, wink: 4, cheer: 5 } as const;
export type PseedFrame = keyof typeof FRAME_INDEX;
/** Multiples of P'Seed's 32-pixel grid. */
export type PseedStep = 1 | 2 | 3 | 4;

function sheetAt(sheet: PSeedOutfitId, frame: PseedFrame) {
  return {
    image: `url(${PSEED_OUTFIT_SHEET[sheet]})`,
    size: "calc(var(--p) * 6) var(--p)",
    position: `calc(var(--p) * ${-FRAME_INDEX[frame]}) 0`,
  };
}

/**
 * One P'Seed. `step` is its size below 1024px, `wideStep` from 1024px up.
 * `sheet` picks the outfit (default: the host with the mic).
 * `light` is a CSS background laid over the character only (screen light on
 * its face); `dim` darkens it to the room; `silhouette` turns it into a dark
 * shape with a lit rim, for an audience seen from behind.
 */
export function PSeed({
  frame,
  step,
  wideStep = step,
  sheet: outfit = "host",
  light,
  dim = 1,
  silhouette,
  className = "",
  style,
}: {
  frame: PseedFrame;
  step: PseedStep;
  wideStep?: PseedStep;
  sheet?: PSeedOutfitId;
  light?: string;
  dim?: number;
  silhouette?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const sheet = sheetAt(outfit, frame);
  const vars = { "--pn": `${step * 32}px`, "--pw": `${wideStep * 32}px` } as CSSProperties;
  const filter = silhouette
    ? `brightness(0) drop-shadow(0 -1px 0 ${silhouette})`
    : dim < 1
      ? `brightness(${dim})`
      : undefined;
  return (
    <span
      aria-hidden="true"
      className={`relative block h-[var(--p)] w-[var(--p)] [--p:var(--pn)] lg:[--p:var(--pw)] ${className}`}
      style={{ ...vars, ...style }}
    >
      <span
        className="absolute inset-0"
        style={{
          backgroundImage: sheet.image,
          backgroundSize: sheet.size,
          backgroundPosition: sheet.position,
          backgroundRepeat: "no-repeat",
          imageRendering: "pixelated",
          filter,
        }}
      />
      {light && !silhouette && (
        <span
          className="absolute inset-0"
          style={{
            background: light,
            imageRendering: "pixelated",
            WebkitMaskImage: sheet.image,
            WebkitMaskSize: sheet.size,
            WebkitMaskPosition: sheet.position,
            WebkitMaskRepeat: "no-repeat",
            maskImage: sheet.image,
            maskSize: sheet.size,
            maskPosition: sheet.position,
            maskRepeat: "no-repeat",
          }}
        />
      )}
    </span>
  );
}

const BEAT_MS = 120;

/** True while `reveal` is past `at`; re-renders only when that flips. */
export function useRevealPast(reveal: MotionValue<number>, at: number): boolean {
  const [past, setPast] = useState(() => reveal.get() > at);
  useMotionValueEvent(reveal, "change", (v) => setPast(v > at));
  return past;
}

/**
 * A shared beat for every P'Seed in a room, ticking only while the room shows.
 * Returns -1 when the reader asks for less motion: everyone stays on idle.
 */
export function usePseedBeat(reveal: MotionValue<number>): number {
  const reduce = useReducedMotion();
  const showing = useRevealPast(reveal, 0.02);
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!showing || reduce) return;
    const id = window.setInterval(() => setBeat((b) => b + 1), BEAT_MS);
    return () => window.clearInterval(id);
  }, [showing, reduce]);
  return reduce ? -1 : beat;
}

function loop(parts: [PseedFrame, number][]): PseedFrame[] {
  return parts.flatMap(([frame, beats]) => Array<PseedFrame>(beats).fill(frame));
}

/** About 5 seconds: idle, a flame flick, a blink, another flick. */
const IDLE_LOOP = loop([
  ["idle", 14],
  ["flick", 3],
  ["idle", 12],
  ["blink", 2],
  ["idle", 8],
  ["flick", 2],
  ["idle", 3],
]);

export function idleFrame(beat: number, offset: number): PseedFrame {
  if (beat < 0) return "idle";
  return IDLE_LOOP[(beat + offset) % IDLE_LOOP.length];
}

// ---------------------------------------------------------------------------
// Behind the canvas.

/** Thin light strips on the ceiling, running back to the wall. */
function Ceiling() {
  const strips = [6, 28, 50, 72, 94];
  const id = useId();
  return (
    <svg
      className="absolute inset-x-0 top-0 h-[calc(var(--rt)_-_1.5%)] w-full lg:h-[calc(var(--rtw)_-_2.5%)]"
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={CREAM} stopOpacity="0.26" />
          <stop offset="1" stopColor={CREAM} stopOpacity="0.07" />
        </linearGradient>
      </defs>
      <rect width="100" height="10" fill="#070912" />
      {strips.map((x) => {
        const far = 50 + (x - 50) * 0.62;
        return (
          <polygon
            key={x}
            points={`${x - 0.7},0 ${x + 0.7},0 ${far + 0.35},9.2 ${far - 0.35},9.2`}
            fill={`url(#${id}s)`}
          />
        );
      })}
      <line x1="0" y1="10" x2="100" y2="10" stroke={CREAM} strokeOpacity="0.12" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** A slow, endless line of readings with no figures on it. */
function Telemetry({ color, seed, rows = 3, live }: { color: string; seed: number; rows?: number; live: boolean }) {
  const reduce = useReducedMotion();
  // A deterministic walk, drawn twice side by side so the drift loops cleanly.
  const points = (row: number) => {
    const out: string[] = [];
    let y = 0;
    for (let i = 0; i <= 40; i++) {
      const wave = Math.sin((i + seed * 7 + row * 13) * 0.55) * 0.55 + Math.sin((i + row * 5) * 1.7 + seed) * 0.35;
      y = i % 40 === 0 ? 0 : wave;
      out.push(`${(i / 40) * 100},${y.toFixed(2)}`);
    }
    return out.join(" ");
  };
  return (
    <div className="absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute inset-y-0 left-0 w-[200%]"
        animate={reduce || !live ? undefined : { x: ["0%", "-50%"] }}
        transition={{ duration: 14 + seed * 3, ease: "linear", repeat: Infinity }}
      >
        {Array.from({ length: rows }, (_, row) => (
          <svg
            key={row}
            className="absolute left-0 w-full"
            style={{ top: `${((row + 0.5) / rows) * 100 - 12}%`, height: "24%" }}
            viewBox="0 -1.2 200 2.4"
            preserveAspectRatio="none"
          >
            {[0, 100].map((dx) => (
              <polyline
                key={dx}
                transform={`translate(${dx} 0)`}
                points={points(row)}
                fill="none"
                stroke={row === 0 ? color : CREAM}
                strokeOpacity={row === 0 ? 0.75 : 0.28}
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        ))}
      </motion.div>
    </div>
  );
}

/** A small wall screen: a thin grid and drifting readings. */
function WallScreen({
  className,
  color,
  seed,
  rows,
  live,
}: {
  className: string;
  color: string;
  seed: number;
  rows?: number;
  live: boolean;
}) {
  return (
    <div
      className={`absolute border-[3px] border-[#0c0f1b] ${className}`}
      style={{
        background: `linear-gradient(${CREAM}0a 1px, transparent 1px) 0 0 / 100% 25%, #050812`,
        boxShadow: `0 0 0 1px ${CREAM}12`,
      }}
    >
      <Telemetry color={color} seed={seed} rows={rows} live={live} />
    </div>
  );
}

/** The frame around the main screen, sized to MISSION_SCREEN. */
function Bezel() {
  return (
    <>
      <div
        className="absolute -inset-[7px] border-[6px] border-[#0b0e19] lg:-inset-[10px] lg:border-[9px]"
        style={{ boxShadow: `0 0 0 1px ${CREAM}1f, inset 0 0 0 1px #000` }}
      />
      <div className="absolute -bottom-[7px] right-3 flex translate-y-[1px] gap-1.5 lg:-bottom-[10px] lg:right-5 lg:gap-2">
        {[CYAN, GOLD, CYAN].map((c, i) => (
          <span key={i} className="block h-[3px] w-[3px] lg:h-1 lg:w-1" style={{ background: c, opacity: 0.8 }} />
        ))}
      </div>
    </>
  );
}

export function MissionControlBack({ reveal }: { reveal: MotionValue<number> }) {
  const room = useTransform(reveal, [0, 0.3], [0, 1]);
  const screens = useTransform(reveal, [0.3, 0.75], [0, 1]);
  const bezel = useTransform(reveal, [0.6, 0.85], [0, 1]);
  const live = useRevealPast(reveal, 0.3);
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ ...rectVars(MISSION_SCREEN), opacity: room }}
    >
      {/* The back wall: dark panels with faint seams. */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            `repeating-linear-gradient(90deg, transparent 0 calc(12.5% - 1px), ${CREAM}08 calc(12.5% - 1px) 12.5%)`,
            "linear-gradient(180deg, #070a15 0%, #080c19 45%, #05070f 75%, #030409 100%)",
          ].join(", "),
        }}
      />
      {/* The wainscot rail the main screen stands on. */}
      <div
        className="absolute inset-x-0 top-[calc(var(--rb)_+_1.5%)] h-px lg:top-[calc(var(--rbw)_+_2.5%)]"
        style={{ background: `${CREAM}14` }}
      />
      <Ceiling />
      <motion.div className="absolute inset-0" style={{ opacity: screens }}>
        <WallScreen className="left-[4%] top-[9%] h-[17%] w-[19%] lg:left-[4%] lg:top-[16%] lg:h-[17%] lg:w-[17%]" color={CYAN} seed={1} rows={2} live={live} />
        <WallScreen className="right-[4%] top-[9%] h-[17%] w-[19%] lg:right-[4%] lg:top-[16%] lg:h-[17%] lg:w-[17%]" color={GOLD} seed={2} rows={2} live={live} />
        <WallScreen className="hidden lg:left-[4%] lg:top-[37%] lg:block lg:h-[13%] lg:w-[17%]" color={GOLD} seed={3} live={live} />
        <WallScreen className="hidden lg:right-[4%] lg:top-[37%] lg:block lg:h-[13%] lg:w-[17%]" color={CYAN} seed={4} live={live} />
      </motion.div>
      <motion.div className={RECT_CLASS} style={{ opacity: bezel }}>
        <Bezel />
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// The five console screens: one small graphic per item, no figures on any.

type GraphicProps = { on: MotionValue<number> };

const stroke = { vectorEffect: "non-scaling-stroke" as const, strokeWidth: 1 };

/** Business model: the nine boxes of a business model canvas, with notes. */
function CanvasGraphic({ on }: GraphicProps) {
  const notes = useTransform(on, [0.2, 1], [0, 1]);
  const xs = [4, 26.4, 48.8, 71.2, 93.6];
  const w = 22.4;
  const notePos: [number, number, string][] = [
    [7, 8, CYAN], [12, 26, CYAN], [29, 8, GOLD], [30, 27, GOLD], [52, 9, FLAME], [58, 17, FLAME],
    [53, 27, GOLD], [75, 8, CYAN], [80, 27, CYAN], [97, 9, FLAME], [104, 18, FLAME], [8, 47, CYAN],
    [16, 47, CYAN], [65, 47, GOLD], [73, 47, GOLD], [81, 47, FLAME],
  ];
  return (
    <svg viewBox="0 0 120 60" className="block w-full" fill="none">
      <rect x={xs[2]} y="4" width={w} height="36" fill={GOLD} fillOpacity="0.12" />
      {xs.map((x, i) => (
        <rect key={x} x={x} y="4" width={w} height="36" stroke={i === 2 ? GOLD : CREAM} strokeOpacity={i === 2 ? 0.7 : 0.35} {...stroke} />
      ))}
      <line x1={xs[1]} y1="22" x2={xs[1] + w} y2="22" stroke={CREAM} strokeOpacity="0.35" {...stroke} />
      <line x1={xs[3]} y1="22" x2={xs[3] + w} y2="22" stroke={CREAM} strokeOpacity="0.35" {...stroke} />
      <rect x="4" y="42" width="56" height="14" stroke={CREAM} strokeOpacity="0.35" {...stroke} />
      <rect x="60" y="42" width="56" height="14" stroke={CREAM} strokeOpacity="0.35" {...stroke} />
      <motion.g style={{ opacity: notes }}>
        {notePos.map(([x, y, c]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="6" height="4.5" fill={c} fillOpacity="0.85" />
        ))}
      </motion.g>
    </svg>
  );
}

/** Go-to-market: a dot map, rings around where it starts, the first customers. */
function MapGraphic({ on }: GraphicProps) {
  const route = useTransform(on, [0.2, 1], [0, 1]);
  const dots: [number, number][] = [];
  for (let x = 6; x <= 114; x += 9) for (let y = 6; y <= 54; y += 8) dots.push([x, y]);
  const hub: [number, number] = [38, 34];
  const first: [number, number][] = [[46, 28], [31, 40], [45, 42], [53, 35], [30, 27]];
  const next: [number, number][] = [[80, 18], [93, 30], [74, 46], [103, 14], [100, 44]];
  return (
    <svg viewBox="0 0 120 60" className="block w-full" fill="none">
      {dots.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.8" fill={CREAM} fillOpacity="0.18" />
      ))}
      {[7, 13, 19].map((r) => (
        <circle key={r} cx={hub[0]} cy={hub[1]} r={r} stroke={CYAN} strokeOpacity={0.5 - r * 0.015} strokeDasharray="2 2" {...stroke} />
      ))}
      {first.map(([x, y]) => (
        <motion.line key={`l${x}`} x1={hub[0]} y1={hub[1]} x2={x} y2={y} stroke={GOLD} strokeOpacity="0.6" style={{ pathLength: route }} {...stroke} />
      ))}
      <motion.path
        d={`M${hub[0] + 20} ${hub[1] - 6} C 66 22, 74 18, 86 22`}
        stroke={CREAM}
        strokeOpacity="0.45"
        strokeDasharray="2 2.5"
        style={{ opacity: route }}
        {...stroke}
      />
      {next.map(([x, y]) => (
        <circle key={`n${x}`} cx={x} cy={y} r="1.6" stroke={CREAM} strokeOpacity="0.45" {...stroke} />
      ))}
      {first.map(([x, y]) => (
        <circle key={`f${x}`} cx={x} cy={y} r="2" fill={FLAME} />
      ))}
      <rect x={hub[0] - 2} y={hub[1] - 2} width="4" height="4" fill={GOLD} />
    </svg>
  );
}

/** Unit economics: what one sale brings in, against what it costs, and the margin left. */
function UnitGraphic({ on }: GraphicProps) {
  const margin = useTransform(on, [0.2, 1], [0, 30]);
  return (
    <svg viewBox="0 0 120 60" className="block w-full" fill="none">
      <rect x="6" y="10" width="108" height="11" fill={CREAM} fillOpacity="0.1" stroke={CREAM} strokeOpacity="0.4" {...stroke} />
      <rect x="6" y="29" width="38" height="11" fill={CYAN} fillOpacity="0.6" />
      <rect x="44" y="29" width="24" height="11" fill={CYAN} fillOpacity="0.38" />
      <rect x="68" y="29" width="16" height="11" fill={CYAN} fillOpacity="0.2" />
      <motion.rect x="84" y="29" height="11" fill={GOLD} style={{ width: margin }} />
      <line x1="84" y1="6" x2="84" y2="46" stroke={CREAM} strokeOpacity="0.4" strokeDasharray="1.5 1.5" {...stroke} />
      <path d="M84 47 v4 h30 v-4" stroke={GOLD} strokeOpacity="0.8" {...stroke} />
      <line x1="99" y1="51" x2="99" y2="55" stroke={GOLD} strokeOpacity="0.8" {...stroke} />
    </svg>
  );
}

/** Financials: costs and income over time, and the point where income passes costs. */
function FinanceGraphic({ on }: GraphicProps) {
  const draw = useTransform(on, [0.1, 1], [0, 1]);
  const cross = useTransform(on, [0.8, 1], [0, 1]);
  return (
    <svg viewBox="0 0 120 60" className="block w-full" fill="none">
      {[16, 28, 40].map((y) => (
        <line key={y} x1="10" y1={y} x2="114" y2={y} stroke={CREAM} strokeOpacity="0.08" {...stroke} />
      ))}
      <path d="M10 5 V52 H115" stroke={CREAM} strokeOpacity="0.35" {...stroke} />
      <motion.path d="M10 30 C40 28, 70 26, 114 22" stroke={CYAN} style={{ pathLength: draw }} {...stroke} strokeWidth={1.5} />
      <motion.path d="M10 50 C40 46, 60 32, 114 8" stroke={GOLD} style={{ pathLength: draw }} {...stroke} strokeWidth={1.5} />
      <motion.g style={{ opacity: cross }}>
        <line x1="78" y1="27" x2="78" y2="52" stroke={CREAM} strokeOpacity="0.4" strokeDasharray="1.5 1.5" {...stroke} />
        <circle cx="78" cy="24.6" r="2.4" fill={INK} stroke={CREAM} {...stroke} />
      </motion.g>
    </svg>
  );
}

/** The ask and de-risking: an amount still to fill in, and a checklist being ticked. */
function AskGraphic({ on }: GraphicProps) {
  const ticks = useTransform(on, [0.4, 1], [0, 1]);
  const reduce = useReducedMotion();
  const rows = [12, 27, 42];
  const lengths = [30, 24, 34];
  return (
    <svg viewBox="0 0 120 60" className="block w-full" fill="none">
      <text x="6" y="34" fill={GOLD} fontSize="17" style={{ fontFamily: EL_FONT.display }}>
        ฿
      </text>
      <rect x="20" y="20" width="40" height="17" stroke={GOLD} strokeOpacity="0.75" {...stroke} />
      <motion.line
        x1="25"
        y1="24"
        x2="25"
        y2="33"
        stroke={CREAM}
        {...stroke}
        animate={reduce ? undefined : { opacity: [1, 1, 0, 0] }}
        transition={{ duration: 1.1, repeat: Infinity, times: [0, 0.5, 0.5, 1] }}
      />
      <line x1="20" y1="44" x2="60" y2="44" stroke={CREAM} strokeOpacity="0.16" {...stroke} />
      <line x1="20" y1="49" x2="48" y2="49" stroke={CREAM} strokeOpacity="0.16" {...stroke} />
      {rows.map((y, i) => (
        <g key={y}>
          <rect x="70" y={y} width="6" height="6" stroke={i < 2 ? CYAN : CREAM} strokeOpacity={i < 2 ? 0.9 : 0.4} {...stroke} />
          {i < 2 && (
            <motion.path d={`M71.3 ${y + 3.1} l1.6 1.7 l3 -3.6`} stroke={CYAN} style={{ pathLength: ticks }} {...stroke} strokeWidth={1.4} />
          )}
          <line x1="81" y1={y + 3} x2={81 + lengths[i]} y2={y + 3} stroke={CREAM} strokeOpacity={i < 2 ? 0.45 : 0.22} {...stroke} />
        </g>
      ))}
    </svg>
  );
}

const GRAPHICS = [CanvasGraphic, MapGraphic, UnitGraphic, FinanceGraphic, AskGraphic];

/** Grid placement: 3 + 2 on phones, one row of five from 1024px. */
const SLOT = [
  "col-span-2 lg:col-span-1",
  "col-span-2 lg:col-span-1",
  "col-span-2 lg:col-span-1",
  "col-span-2 col-start-2 lg:col-span-1 lg:col-start-auto",
  "col-span-2 lg:col-span-1",
];
/** The console curves round the viewer: outer screens turn in. */
const TILT: [number, number][] = [
  [9, 16],
  [0, 8],
  [-9, 0],
  [5, -8],
  [-5, -16],
];
/** Outer screens sit lower on the curved desk (wide only). */
const DROP = [3.2, 1, 0, 1, 3.2];

/** Each console runs its "prepare for launch" check live with the scroll (./checks.ts): it draws while checking, then stamps. */
function ConsoleScreen({
  index,
  progress,
  children,
}: {
  index: number;
  progress: MotionValue<number>;
  children: (on: MotionValue<number>) => ReactNode;
}) {
  const item = RFW_PROCESS[1].checks[index];
  const run = CHECK_RUNS[1];
  const start = run.start + index * run.step;
  const on = useTransform(progress, [start, start + 0.016], [0, 1]);
  const content = useTransform(progress, [start - 0.03, start], [0.35, 1]);
  const [state, setState] = useState<CheckState>(() => checkState(progress.get(), 1, index));
  useMotionValueEvent(progress, "change", (v) => {
    const next = checkState(v, 1, index);
    if (next !== state) setState(next);
  });
  const [tn, tw] = TILT[index];
  return (
    <div
      className={`${SLOT[index]} flex flex-col [--tilt:var(--tn)] [--drop:0px] lg:[--drop:var(--dw)] lg:[--tilt:var(--tw)]`}
      style={
        {
          "--tn": `${tn}deg`,
          "--tw": `${tw}deg`,
          "--dw": `${DROP[index]}svh`,
          transform: "translateY(var(--drop)) rotateY(var(--tilt)) rotateX(8deg)",
          transformOrigin: "50% 100%",
        } as CSSProperties
      }
    >
      <div
        className="relative flex flex-1 flex-col border-[3px] border-[#0d1120] px-2 pb-2 pt-1.5 lg:border-4 lg:px-3 lg:pb-3 lg:pt-2.5"
        style={{
          background: "linear-gradient(180deg, #08101d 0%, #050a14 100%)",
          boxShadow: state === "checking" ? `0 0 0 1px ${GOLD}aa` : `0 0 0 1px ${CREAM}14`,
        }}
      >
        <span
          aria-hidden="true"
          className={`absolute right-1.5 top-1.5 grid h-3 w-3 place-items-center text-[9px] leading-none lg:right-2 lg:top-2 ${state === "checking" ? "animate-pulse" : ""}`}
          style={{
            color: INK,
            backgroundColor: state === "passed" ? GOLD : state === "checking" ? `${GOLD}66` : "transparent",
            border: state === "pending" ? `1px solid ${GOLD}55` : "none",
          }}
        >
          {state === "passed" ? "✓" : ""}
        </span>
        <motion.div className="flex flex-1 flex-col" style={{ opacity: content }}>
          <p
            className="min-h-[2.5em] text-[11px] leading-[1.25] lg:min-h-0 lg:text-sm lg:leading-snug"
            style={{ fontFamily: BODY_FONT, color: CREAM }}
          >
            {item.th}
          </p>
          <p
            className="mt-0.5 text-[8.5px] leading-tight lg:truncate tracking-[0.02em] lg:text-[11px]"
            style={{ fontFamily: EL_FONT.mono, color: GOLD, opacity: 0.75 }}
          >
            {item.en}
          </p>
          <div className="mt-auto pt-1.5 lg:pt-2.5">{children(on)}</div>
        </motion.div>
      </div>
      {/* The stand. */}
      <div className="mx-auto h-[1.2svh] w-[22%] bg-[#0b0e1a] lg:h-[1.6svh]" style={{ boxShadow: `inset 1px 0 0 ${CREAM}0d` }} />
    </div>
  );
}

/** A long console desk, its top catching the screens' light. */
function NearDesk() {
  const id = useId();
  return (
    <svg className="absolute inset-x-0 bottom-0 h-[30%] w-full lg:h-[44%]" viewBox="0 0 1000 200" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#151a2c" />
          <stop offset="1" stopColor="#0c1020" />
        </linearGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#080a14" />
          <stop offset="1" stopColor="#020308" />
        </linearGradient>
      </defs>
      <path d="M-20 40 Q500 0 1020 40 L1020 92 Q500 52 -20 92 Z" fill={`url(#${id}t)`} />
      <path d="M-20 92 Q500 52 1020 92 L1020 200 L-20 200 Z" fill={`url(#${id}f)`} />
      <path d="M-20 40 Q500 0 1020 40" stroke={CYAN} strokeOpacity="0.28" fill="none" vectorEffect="non-scaling-stroke" />
      <path d="M-20 92 Q500 52 1020 92" stroke={CREAM} strokeOpacity="0.1" fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The far row: operators behind their desks, lit by the consoles facing them. */
const OPERATORS: { x: string; offset: number }[] = [
  { x: "left-[3%] lg:left-[7%]", offset: 0 },
  { x: "hidden lg:block lg:left-[17%]", offset: 17 },
  { x: "hidden lg:block lg:right-[17%]", offset: 9 },
  { x: "right-[3%] lg:right-[7%]", offset: 26 },
];

/** Console light on their faces, strongest just above the desk edge. */
const SCREEN_LIGHT = `linear-gradient(0deg, ${CYAN}59 0%, ${CYAN}40 22%, ${CYAN}14 45%, transparent 62%)`;

function FarRow({ beat }: { beat: number }) {
  return (
    <div className="absolute inset-x-0 top-[calc(var(--rb)_+_0.5%)] h-[12%] lg:top-[calc(var(--rbw)_+_0.5%)] lg:h-[13%]">
      {OPERATORS.map((op) => (
        <div key={op.x} className={`absolute bottom-[45%] ${op.x}`}>
          {/* The desk edge hides the legs. */}
          <div className="translate-y-[22%]">
            <PSeed frame={idleFrame(beat, op.offset)} step={2} wideStep={3} dim={0.8} light={SCREEN_LIGHT} />
          </div>
        </div>
      ))}
      <div
        className="absolute inset-x-0 bottom-0 h-[45%]"
        style={{ background: "linear-gradient(180deg, #11152b 0%, #070912 100%)", boxShadow: `inset 0 1px 0 ${CREAM}1f` }}
      />
      {/* Each operator's low console, its screen tilted up toward them. */}
      {OPERATORS.map((op) => (
        <div
          key={`c${op.x}`}
          className={`absolute bottom-[45%] h-1.5 w-16 lg:h-2 lg:w-24 ${op.x}`}
          style={{
            background: "#0a0d18",
            boxShadow: `inset 0 1px 0 ${CYAN}80`,
            clipPath: "polygon(8% 0, 92% 0, 100% 100%, 0 100%)",
          }}
        />
      ))}
    </div>
  );
}

export function MissionControlFront({ reveal, progress }: { reveal: MotionValue<number>; progress: MotionValue<number> }) {
  const beat = usePseedBeat(reveal);
  const show = useTransform(reveal, [0, 0.35], [0, 1]);
  const farY = useTransform(reveal, [0, 0.6], ["40%", "0%"]);
  const nearY = useTransform(reveal, [0, 0.7], ["70%", "0%"]);
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ ...rectVars(MISSION_SCREEN), opacity: show }}
    >
      <motion.div className="absolute inset-0" style={{ y: farY }}>
        <FarRow beat={beat} />
      </motion.div>
      <motion.div className="absolute inset-x-0 bottom-0 h-[42%] lg:h-[33%]" style={{ y: nearY }}>
        <NearDesk />
        <div
          className="relative mx-auto grid h-[86%] w-full max-w-[1320px] grid-cols-6 content-start gap-x-2 gap-y-[2svh] px-3 pt-[1svh] lg:h-[74%] lg:grid-cols-5 lg:gap-x-[1.6%] lg:px-[4%] lg:pt-[2.5svh]"
          style={{ perspective: "900px" }}
        >
          {GRAPHICS.map((Graphic, i) => (
            <ConsoleScreen key={i} index={i} progress={progress}>
              {(on) => <Graphic on={on} />}
            </ConsoleScreen>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
