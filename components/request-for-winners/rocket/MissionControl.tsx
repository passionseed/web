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
import { CheckFocus } from "./CheckFocus";
import { CHECK_RUNS, checkState, type CheckState } from "./checks";
import {
  ALT_AT,
  ALT_KM,
  END_S,
  FLIGHT_EVENTS,
  SPEED_AT,
  SPEED_KMH,
  between,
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
 * per "prepare for launch" item). Phones have no room for nine screens, so
 * they get the main one and, under it, one check at a time (./CheckFocus).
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

/** Ceiling baffles running back to the wall, lights off: only the screens light the room. */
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
        {/* The baffles catch a little of the main screen's light near the wall. */}
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={CREAM} stopOpacity="0.015" />
          <stop offset="1" stopColor={SCREEN_BLUE} stopOpacity="0.1" />
        </linearGradient>
      </defs>
      <rect width="100" height="10" fill="#04050b" />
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
      <line x1="0" y1="10" x2="100" y2="10" stroke={CREAM} strokeOpacity="0.06" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The blue-white of the main screen (sky and Earth), for the light it throws. */
const SCREEN_BLUE = "#8fb4ff";

const stroke = { vectorEffect: "non-scaling-stroke" as const, strokeWidth: 1 };

/** Mission elapsed time at p as a fraction of the whole flight (lift-off to orbit). */
const flownAt = (p: number) => Math.min(1, metAt(p) / END_S);

function hms(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

/**
 * A monotone cubic through the points (the same curve as d3's monotoneX), so
 * a plot never swings past a reading it was given.
 */
function monotonePath(points: readonly (readonly [number, number])[]): string {
  const n = points.length;
  const h: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(points[i + 1][0] - points[i][0]);
    m.push(h[i] ? (points[i + 1][1] - points[i][1]) / h[i] : 0);
  }
  const t: number[] = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const p = (m[i - 1] * h[i] + m[i] * h[i - 1]) / (h[i - 1] + h[i]);
    t[i] = (Math.sign(m[i - 1]) + Math.sign(m[i])) * Math.min(Math.abs(m[i - 1]), Math.abs(m[i]), 0.5 * Math.abs(p)) || 0;
  }
  t[0] = (3 * m[0] - t[1]) / 2;
  t[n - 1] = (3 * m[n - 2] - t[n - 2]) / 2;
  const f = (v: number) => Number(v.toFixed(2));
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const k = h[i] / 3;
    d += ` C${f(x0 + k)} ${f(y0 + t[i] * k)} ${f(x1 - k)} ${f(y1 - t[i + 1] * k)} ${f(x1)} ${f(y1)}`;
  }
  return d;
}

/** One of the room's wall screens: a title, its unit, and what it shows. */
function WallScreen({
  className,
  title,
  unit,
  children,
}: {
  className: string;
  title: string;
  unit: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={`absolute flex flex-col overflow-hidden border-[3px] border-[#090b14] px-1.5 pb-1.5 pt-1 lg:border-4 lg:px-2.5 lg:pb-2 lg:pt-1.5 ${className}`}
      style={{
        background: `linear-gradient(${CREAM}06 1px, transparent 1px) 0 0 / 100% 20%, #03050c`,
        boxShadow: `0 0 0 1px ${CREAM}0d`,
        fontFamily: EL_FONT.mono,
      }}
    >
      <div
        className="flex items-baseline justify-between gap-1 whitespace-nowrap text-[7px] leading-[10px] tracking-[0.06em] lg:text-[9px] lg:leading-[12px] lg:tracking-[0.1em]"
        style={{ color: CREAM }}
      >
        <span style={{ opacity: 0.6 }}>{title}</span>
        <span style={{ opacity: 0.4 }}>{unit}</span>
      </div>
      {children}
    </div>
  );
}

/** The big live number on a wall screen. */
function Readout({ value, color = CREAM }: { value: MotionValue<string>; color?: string }) {
  return (
    <motion.span
      className="block whitespace-nowrap text-[12px] leading-[16px] tabular-nums lg:text-[22px] lg:leading-[28px]"
      style={{ color }}
    >
      {value}
    </motion.span>
  );
}

/**
 * A flight table plotted against mission time, lift-off to orbit: the planned
 * flight dashed and faint, the flown part solid up to now, a hairline at now,
 * and a reference line (the orbit it is climbing to).
 */
function FlightPlot({
  at,
  values,
  max,
  target,
  targetLabel,
  grid,
  color,
  progress,
}: {
  at: readonly number[];
  values: readonly number[];
  max: number;
  target: number;
  targetLabel: string;
  grid: readonly number[];
  color: string;
  progress: MotionValue<number>;
}) {
  const y = (v: number) => 100 - (v / max) * 100;
  const d = monotonePath(at.map((p, i) => [flownAt(p) * 100, y(values[i])] as const));
  const clip = useTransform(progress, (p) => `inset(0 ${(1 - flownAt(p)) * 100}% 0 0)`);
  const now = useTransform(progress, (p) => `${flownAt(p) * 100}%`);
  return (
    <div className="relative mt-1 min-h-0 flex-1 lg:mt-1.5">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
        {grid.map((v) => (
          <line key={v} x1="0" y1={y(v)} x2="100" y2={y(v)} stroke={CREAM} strokeOpacity="0.07" {...stroke} />
        ))}
        <line x1="0" y1={y(target)} x2="100" y2={y(target)} stroke={CREAM} strokeOpacity="0.28" strokeDasharray="1 2" {...stroke} />
        <path d="M0 0 V100 H100" stroke={CREAM} strokeOpacity="0.2" {...stroke} />
        <path d={d} stroke={CREAM} strokeOpacity="0.16" strokeDasharray="2 2" {...stroke} />
      </svg>
      <motion.svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        fill="none"
        style={{ clipPath: clip }}
      >
        <path d={d} stroke={color} {...stroke} strokeWidth={1.5} />
      </motion.svg>
      <motion.span className="absolute inset-y-0 w-px" style={{ left: now, background: CREAM, opacity: 0.3 }} />
      <span
        className="absolute right-0.5 text-[6px] leading-none tracking-[0.06em] lg:right-1 lg:text-[8px]"
        style={{ bottom: `calc(${100 - y(target)}% + 2px)`, color: CREAM, opacity: 0.5 }}
      >
        {targetLabel}
      </span>
      <span
        className="absolute -bottom-px left-1 hidden translate-y-full pt-0.5 text-[8px] leading-none lg:block"
        style={{ color: CREAM, opacity: 0.35 }}
      >
        T+ 00:00
      </span>
      <span
        className="absolute -bottom-px right-0 hidden translate-y-full pt-0.5 text-[8px] leading-none lg:block"
        style={{ color: CREAM, opacity: 0.35 }}
      >
        {mmss(END_S)}
      </span>
    </div>
  );
}

const kmhText = (v: number) => Math.round(v).toLocaleString("en-US");
const kmText = (v: number) => v.toFixed(1);

function AltitudeScreen({ progress, className }: { progress: MotionValue<number>; className: string }) {
  const value = useTransform(progress, (p) => kmText(between(p, ALT_AT, ALT_KM)));
  return (
    <WallScreen className={className} title="ALTITUDE" unit="KM">
      <Readout value={value} />
      <div className="flex min-h-0 flex-1 flex-col pb-0 lg:pb-2.5">
        <FlightPlot
          at={ALT_AT}
          values={ALT_KM}
          max={200}
          target={185}
          targetLabel="ORBIT 185"
          grid={[50, 100, 150]}
          color={CYAN}
          progress={progress}
        />
      </div>
    </WallScreen>
  );
}

function VelocityScreen({ progress, className }: { progress: MotionValue<number>; className: string }) {
  const value = useTransform(progress, (p) => kmhText(between(p, SPEED_AT, SPEED_KMH)));
  return (
    <WallScreen className={className} title="VELOCITY" unit="KM/H">
      <Readout value={value} />
      <div className="flex min-h-0 flex-1 flex-col pb-0 lg:pb-2.5">
        <FlightPlot
          at={SPEED_AT}
          values={SPEED_KMH}
          max={30000}
          target={28000}
          targetLabel="ORBIT 28,000"
          grid={[10000, 20000]}
          color={GOLD}
          progress={progress}
        />
      </div>
    </WallScreen>
  );
}

/** Every event of the flight, lift-off to orbit: the flight evaluation's list, then the third stage. */
const LOG = [
  ...FLIGHT_EVENTS,
  { s: 552, label: "S-IVB IGNITION", short: "S-IVB IGN" },
  { s: 699, label: "S-IVB CUTOFF, ORBIT", short: "ORBIT" },
];

/** Passed events read bright, the latest in gold; the ones still to come stay dim. */
function LogRow({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const event = LOG[index];
  const next = LOG[index + 1]?.s ?? Infinity;
  const color = useTransform(progress, (p) => {
    const s = metAt(p);
    if (s < event.s) return `${CREAM}40`;
    return s < next ? GOLD : `${CREAM}c0`;
  });
  return (
    <motion.li className="flex gap-1.5 whitespace-nowrap lg:gap-3" style={{ color }}>
      <span className="tabular-nums">{mmss(event.s)}</span>
      <span className="lg:hidden">{event.short}</span>
      <span className="hidden lg:inline">{event.label}</span>
    </motion.li>
  );
}

function EventScreen({ progress, className }: { progress: MotionValue<number>; className: string }) {
  return (
    <WallScreen className={className} title="EVENTS" unit="T+">
      <ol className="mt-1 text-[7px] leading-[10.5px] lg:mt-1.5 lg:text-[10px] lg:leading-[12.5px]">
        {LOG.map((event, i) => (
          <LogRow key={event.s} index={i} progress={progress} />
        ))}
      </ol>
    </WallScreen>
  );
}

/**
 * The stage burning now and its engines, seen from below: four outboard and
 * one centre. Apollo 11's cutoffs: the S-IC centre engine at T+2:15, all at
 * 2:41; S-II ignition at 2:44, its centre engine out at 7:40, all at 9:08;
 * the S-IVB's one J-2 from 9:12 to 11:39.
 */
const STAGES = [
  { until: 162, name: "S-IC", kind: "5 × F-1", count: 5, ignite: 0, centerOff: 135, outerOff: 161 },
  { until: 550, name: "S-II", kind: "5 × J-2", count: 5, ignite: 164, centerOff: 460, outerOff: 548 },
  { until: Infinity, name: "S-IVB", kind: "1 × J-2", count: 1, ignite: 552, centerOff: 699, outerOff: 699 },
] as const;

const stageOf = (s: number) => STAGES.find((stage) => s < stage.until) ?? STAGES[STAGES.length - 1];

/** Engine 0 is the centre one. */
function burning(s: number, engine: number): boolean {
  const stage = stageOf(s);
  if (engine > 0 && stage.count === 1) return false;
  return s >= stage.ignite && s < (engine === 0 ? stage.centerOff : stage.outerOff);
}

const ENGINE_AT: [number, number][] = [
  [20, 20],
  [8, 8],
  [32, 8],
  [8, 32],
  [32, 32],
];

function Engine({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const fill = useTransform(progress, (p) => (burning(metAt(p), index) ? 0.9 : 0));
  const ring = useTransform(progress, (p) => (index > 0 && stageOf(metAt(p)).count === 1 ? 0 : 0.45));
  const [cx, cy] = ENGINE_AT[index];
  return (
    <>
      <motion.circle cx={cx} cy={cy} r="5.5" stroke={CREAM} style={{ strokeOpacity: ring }} {...stroke} />
      <motion.circle cx={cx} cy={cy} r="3.6" fill={GOLD} style={{ opacity: fill }} />
    </>
  );
}

function EngineScreen({ progress, className }: { progress: MotionValue<number>; className: string }) {
  const clock = useTransform(progress, (p) => hms(metAt(p)));
  const stage = useTransform(progress, (p): string => stageOf(metAt(p)).name);
  const kind = useTransform(progress, (p): string => stageOf(metAt(p)).kind);
  return (
    <WallScreen className={className} title="MISSION TIME" unit="T+">
      <Readout value={clock} />
      <div className="mt-1 flex min-h-0 flex-1 flex-col items-start gap-1 lg:mt-1.5 lg:flex-row lg:items-center lg:gap-4">
        <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0 lg:h-[60px] lg:w-[60px]" fill="none">
          {ENGINE_AT.map((_, i) => (
            <Engine key={i} index={i} progress={progress} />
          ))}
        </svg>
        <div className="text-[7px] leading-[10px] lg:text-[10px] lg:leading-[14px]" style={{ color: CREAM }}>
          <motion.span className="block" style={{ opacity: 0.85 }}>
            {stage}
          </motion.span>
          <motion.span className="block" style={{ opacity: 0.45 }}>
            {kind}
          </motion.span>
        </div>
      </div>
    </WallScreen>
  );
}

/** The frame around the main screen, sized to MISSION_SCREEN. */
function Bezel() {
  return (
    <>
      <div
        className="absolute -inset-[7px] border-[6px] border-[#0a0c16] lg:-inset-[10px] lg:border-[9px]"
        style={{ boxShadow: `0 0 0 1px ${CREAM}14, inset 0 0 0 1px #000` }}
      />
      <div className="absolute -bottom-[7px] right-3 flex translate-y-[1px] gap-1.5 lg:-bottom-[10px] lg:right-5 lg:gap-2">
        {[CYAN, GOLD, CYAN].map((c, i) => (
          <span key={i} className="block h-[3px] w-[3px] lg:h-1 lg:w-1" style={{ background: c, opacity: 0.8 }} />
        ))}
      </div>
    </>
  );
}

/** Wall screens: two a side, beside the main screen. */
// Phones: the 16:9 main screen spans the top, the operators sit under it, and the four telemetry
// screens run in one row above the consoles. Wide screens: two a side of the main screen.
const WALL = {
  altitude: "left-[2%] top-[45.5%] h-[14%] w-[23%] lg:left-[4%] lg:top-[12%] lg:h-[19%] lg:w-[17%]",
  events: "left-[26.5%] top-[45.5%] h-[14%] w-[23%] lg:left-[4%] lg:top-[34%] lg:h-[19%] lg:w-[17%]",
  velocity: "left-[51%] top-[45.5%] h-[14%] w-[23%] lg:left-auto lg:right-[4%] lg:top-[12%] lg:h-[19%] lg:w-[17%]",
  engines: "left-[75.5%] top-[45.5%] h-[14%] w-[22.5%] lg:left-auto lg:right-[4%] lg:top-[34%] lg:h-[19%] lg:w-[17%]",
};

export function MissionControlBack({ reveal, progress }: { reveal: MotionValue<number>; progress: MotionValue<number> }) {
  const room = useTransform(reveal, [0, 0.3], [0, 1]);
  const screens = useTransform(reveal, [0.3, 0.75], [0, 1]);
  const bezel = useTransform(reveal, [0.6, 0.85], [0, 1]);
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ ...rectVars(MISSION_SCREEN), opacity: room }}
    >
      {/* The back wall: near black, its panel seams barely there. */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            `repeating-linear-gradient(90deg, transparent 0 calc(12.5% - 1px), ${CREAM}05 calc(12.5% - 1px) 12.5%)`,
            "linear-gradient(180deg, #03040a 0%, #04060d 45%, #030409 75%, #020306 100%)",
          ].join(", "),
        }}
      />
      {/* The main screen's light on the wall round it, falling off fast. */}
      <motion.div className={RECT_CLASS} style={{ opacity: bezel }}>
        <div
          className="absolute -inset-x-[22%] -inset-y-[16%]"
          style={{ background: `radial-gradient(closest-side, ${SCREEN_BLUE}14, ${SCREEN_BLUE}06 55%, transparent)` }}
        />
      </motion.div>
      {/* The wainscot rail the main screen stands on, lit only under it. */}
      <div
        className="absolute inset-x-0 top-[calc(var(--rb)_+_1.5%)] h-px lg:top-[calc(var(--rbw)_+_2.5%)]"
        style={{ background: `linear-gradient(90deg, transparent 8%, ${SCREEN_BLUE}26 35%, ${SCREEN_BLUE}26 65%, transparent 92%)` }}
      />
      <Ceiling />
      <motion.div className="absolute inset-0 hidden lg:block" style={{ opacity: screens }}>
        <AltitudeScreen progress={progress} className={WALL.altitude} />
        <EventScreen progress={progress} className={WALL.events} />
        <VelocityScreen progress={progress} className={WALL.velocity} />
        <EngineScreen progress={progress} className={WALL.engines} />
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
      className={`${SLOT[index]} relative flex flex-col [--tilt:var(--tn)] [--drop:0px] lg:[--drop:var(--dw)] lg:[--tilt:var(--tw)]`}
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
          {/* Clear of the stamp in the corner. */}
          <p
            className="min-h-[2.5em] pr-4 text-[11px] leading-[1.25] lg:min-h-0 lg:pr-3 lg:text-sm lg:leading-snug"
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
      {/* The screen's light on the desk top round its stand (the top row's stands sit behind the bottom row on phones). */}
      <span
        aria-hidden="true"
        className={`absolute -bottom-[2.4svh] -left-[14%] -right-[14%] h-[4.8svh] ${index < 3 ? "hidden lg:block" : ""}`}
        style={{
          background: `radial-gradient(closest-side, ${state === "checking" ? `${GOLD}24` : state === "passed" ? `${SCREEN_BLUE}1c` : `${SCREEN_BLUE}0e`}, transparent)`,
        }}
      />
      {/* The stand. */}
      <div className="relative mx-auto h-[1.2svh] w-[22%] bg-[#070912] lg:h-[1.6svh]" style={{ boxShadow: `inset 1px 0 0 ${CREAM}0d` }} />
    </div>
  );
}

/**
 * The long console desk nearest the viewer. Its top is lit only by the console
 * screens standing on it (their pools are drawn with each screen), fading to
 * near black at the near edge, which reads as a silhouette against them.
 */
function NearDesk() {
  const id = useId();
  return (
    <svg className="absolute inset-x-0 bottom-0 h-[30%] w-full lg:h-[44%]" viewBox="0 0 1000 200" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0c1020" />
          <stop offset="0.6" stopColor="#070912" />
          <stop offset="1" stopColor="#030409" />
        </linearGradient>
      </defs>
      <path d="M-20 40 Q500 0 1020 40 L1020 92 Q500 52 -20 92 Z" fill={`url(#${id}t)`} />
      <path d="M-20 92 Q500 52 1020 92 L1020 200 L-20 200 Z" fill="#010205" />
      <path d="M-20 40 Q500 0 1020 40" stroke={SCREEN_BLUE} strokeOpacity="0.16" fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The far row: flight controllers behind their desk, facing us, their backs to the main screen. */
const OPERATORS: { x: string; offset: number; side: "left" | "right" }[] = [
  { x: "left-[3%] lg:left-[7%]", offset: 0, side: "left" },
  { x: "hidden lg:block lg:left-[17%]", offset: 17, side: "left" },
  { x: "hidden lg:block lg:right-[17%]", offset: 9, side: "right" },
  { x: "right-[3%] lg:right-[7%]", offset: 26, side: "right" },
];

/**
 * Their own console's light on their faces, strongest just above the desk
 * edge, and the main screen behind them catching the edge nearer to it.
 */
function operatorLight(side: "left" | "right") {
  const own = `linear-gradient(0deg, ${CYAN}52 0%, ${CYAN}38 22%, ${CYAN}12 45%, transparent 62%)`;
  const screen = `linear-gradient(${side === "left" ? "270deg" : "90deg"}, ${SCREEN_BLUE}38 0%, ${SCREEN_BLUE}10 16%, transparent 30%)`;
  return `${own}, ${screen}`;
}

function FarRow({ beat }: { beat: number }) {
  return (
    <div className="absolute inset-x-0 top-[calc(var(--rb)_+_0.5%)] h-[12%] lg:top-[calc(var(--rbw)_+_0.5%)] lg:h-[13%]">
      {OPERATORS.map((op) => (
        <div key={op.x} className={`absolute bottom-[45%] ${op.x}`}>
          {/* The desk edge hides the legs; the collar and tie show above it. */}
          <div className="translate-y-[7%]">
            <PSeed
              frame={idleFrame(beat, op.offset)}
              step={2}
              wideStep={3}
              sheet="control"
              dim={0.62}
              light={operatorLight(op.side)}
            />
          </div>
        </div>
      ))}
      {/* The desk top: dark, with the main screen's light falling on it from behind. */}
      <div
        className="absolute inset-x-0 bottom-0 h-[45%]"
        style={{
          background: [
            `radial-gradient(ellipse 30% 120% at 50% 0%, ${SCREEN_BLUE}1f, transparent 70%)`,
            "linear-gradient(180deg, #0a0d1a 0%, #04050b 100%)",
          ].join(", "),
          boxShadow: `inset 0 1px 0 ${SCREEN_BLUE}1f`,
        }}
      />
      {/* Each operator's low console, its screen tilted up toward them, its light pooled on the desk. */}
      {OPERATORS.map((op) => (
        <div key={`c${op.x}`} className={`absolute bottom-[45%] w-16 lg:w-24 ${op.x}`}>
          <div
            className="h-1.5 lg:h-2"
            style={{
              background: "#080a14",
              boxShadow: `inset 0 1px 0 ${CYAN}80`,
              clipPath: "polygon(8% 0, 92% 0, 100% 100%, 0 100%)",
            }}
          />
          <span
            className="absolute -inset-x-1/4 top-full block h-3 lg:h-4"
            style={{ background: `radial-gradient(closest-side, ${CYAN}26, transparent)` }}
          />
        </div>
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
      <div className="absolute inset-x-5 top-[calc(var(--rb)_+_20%)] sm:inset-x-10 lg:hidden">
        <p className="text-lg text-[#e8e3d9]" style={{ fontFamily: EL_FONT.display }}>
          {RFW_PROCESS[1].titleTh}
        </p>
        <CheckFocus index={1} progress={progress} className="mt-4" />
      </div>
      <motion.div className="absolute inset-x-0 bottom-0 hidden h-[33%] lg:block" style={{ y: nearY }}>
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
