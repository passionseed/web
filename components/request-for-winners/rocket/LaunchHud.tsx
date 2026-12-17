"use client";

import { motion, useTransform, type MotionValue } from "framer-motion";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { RFW } from "../facts";
import { RFW_PROCESS } from "../journey";
import { BODY_FONT } from "../parts";

/**
 * Launch webcast telemetry along the bottom of the pinned launch stage:
 * speed and altitude gauges on the left, the mission clock and
 * the flight timeline in the centre. Every number is Apollo 11's (AS-506
 * flight evaluation): max Q at T+1:23, first stage cutoff (MECO) at 2:41,
 * separation at 2:42, second stage cutoff at 9:08, orbit at 11:39. Under the
 * timeline the program's two phases map the flight onto the 4 weeks.
 * From 640px only: on phones it is too small to read, and the chapter's own
 * words say the same.
 *
 * The flight tables and FLIGHT_EVENTS are exported: mission control's wall
 * screens plot the same flight.
 *
 * Everything is driven by motion values, so scrolling never re-renders React.
 */

const CREAM = "#faf8f4";
const CYAN = EL.toxicCyan;
const GOLD = EL.flameCore;

/** Mission elapsed seconds against scroll progress. */
export const MET_AT = [0.2, 0.56, 0.87, 1];
export const MET_S = [0, 161, 548, 699];
/** The last seconds of the countdown, before lift-off at p 0.2. */
const COUNT_AT = [0.17, 0.2];
const COUNT_S = [9, 0];
export const SPEED_AT = [0.2, 0.25, 0.3, 0.4, 0.56, 0.6, 0.87, 1];
export const SPEED_KMH = [0, 180, 800, 3200, 9900, 9600, 24500, 28000];
export const ALT_AT = [0.2, 0.3, 0.36, 0.42, 0.56, 0.87, 1];
export const ALT_KM = [0, 2.1, 10, 25, 68, 171, 185];

export const END_S = MET_S[MET_S.length - 1];

/**
 * Apollo 11's flight events, mission elapsed seconds (AS-506 flight
 * evaluation, rounded down). `short` fits a 70px wall screen.
 */
export const FLIGHT_EVENTS: { s: number; label: string; short: string }[] = [
  { s: 0, label: "LIFTOFF", short: "LIFTOFF" },
  { s: 83, label: "MAX-Q", short: "MAX-Q" },
  { s: 161, label: "MECO", short: "MECO" },
  { s: 162, label: "STAGE SEP", short: "SEP" },
  { s: 164, label: "S-II IGNITION", short: "S-II IGN" },
  { s: 197, label: "LET JETTISON", short: "LET JETT" },
  { s: 460, label: "S-II CENTER CUTOFF", short: "S-II CECO" },
  { s: 548, label: "S-II CUTOFF", short: "SECO" },
];

/** Shown from p 0.17 to 0.655 (the climb) and 0.875 to 0.945 (orbit); the rooms take the screen between. */
const SHOW_AT = [0.17, 0.18, 0.645, 0.655, 0.875, 0.885, 0.935, 0.945];
const SHOW = [0, 1, 1, 0, 0, 1, 1, 0];

/**
 * Piecewise linear, clamped: the same as `key` in ./flightRig, kept here so
 * this overlay does not pull three.js into the page's first load.
 */
export function between(x: number, at: readonly number[], v: readonly number[]): number {
  if (x <= at[0]) return v[0];
  for (let i = 1; i < at.length; i++) {
    if (x <= at[i]) return v[i - 1] + ((v[i] - v[i - 1]) * (x - at[i - 1])) / (at[i] - at[i - 1]);
  }
  return v[v.length - 1];
}

/** Mission elapsed seconds at scroll progress p (0 before lift-off). */
export const metAt = (p: number) => between(p, MET_AT, MET_S);

/** 161 to "02:41". */
export function mmss(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function hms(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

function clockAt(p: number): string {
  if (p < MET_AT[0]) return `T- ${hms(Math.ceil(between(p, COUNT_AT, COUNT_S)))}`;
  return `T+ ${hms(between(p, MET_AT, MET_S))}`;
}

const pct = (s: number) => `${(s / END_S) * 100}%`;

type Align = "start" | "center" | "end";
/**
 * `low` sits one row nearer the bar, clear of its neighbours' labels. MECO and
 * stage separation are one second apart (about 2px on the bar), so they share
 * one tick and one label. Checked at 350px (phone) and 520px bars: every label
 * keeps at least 5px from the next one on its row.
 */
const EVENTS: { s: number; label: string; align: Align; low?: boolean }[] = [
  { s: 0, label: "LIFTOFF", align: "start" },
  { s: 83, label: "MAX-Q", align: "center", low: true },
  { s: 161, label: "MECO · STAGE SEP", align: "start" },
  { s: 548, label: "SECO", align: "center" },
  { s: 699, label: "ORBIT", align: "end" },
];

const SHIFT: Record<Align, string> = {
  start: "translateX(-0.5px)",
  center: "translateX(-50%)",
  end: "translateX(calc(-100% + 0.5px))",
};

/** One event: its label, a hairline down to the bar, and full brightness once the flight passes it. */
function EventMark({ event, progress }: { event: (typeof EVENTS)[number]; progress: MotionValue<number> }) {
  const at = between(event.s, MET_S, MET_AT);
  const opacity = useTransform(progress, (p) => (p >= at ? 1 : 0.45));
  const leader = event.align === "start" ? "left-0" : event.align === "end" ? "right-0" : "left-1/2";
  return (
    <motion.div className="absolute inset-y-0 w-0" style={{ left: pct(event.s), opacity }}>
      <div
        className={`absolute ${event.low ? "top-[11px]" : "top-0"} whitespace-nowrap text-[8px] leading-[9px] tracking-[0.02em] sm:text-[9px] sm:tracking-[0.06em]`}
        style={{ transform: SHIFT[event.align], color: CREAM, fontFamily: EL_FONT.mono }}
      >
        {event.label}
        <span
          className={`absolute ${leader} top-[10px] w-px ${event.low ? "h-[7px]" : "h-[18px]"}`}
          style={{ background: CREAM, opacity: 0.5 }}
        />
      </div>
    </motion.div>
  );
}

function Timeline({ progress }: { progress: MotionValue<number> }) {
  const flown = useTransform(progress, (p) => between(p, MET_AT, MET_S) / END_S);
  const marker = useTransform(flown, (f) => `${f * 100}%`);
  const start = RFW.startsOn ? formatThaiDate(RFW.startsOn) : null;
  const demo = RFW.demoDayOn ? formatThaiDate(RFW.demoDayOn) : null;
  const phases = [
    { index: 0, from: 0, to: 161, color: CYAN },
    { index: 1, from: 164, to: 548, color: GOLD },
  ] as const;
  return (
    <div className="w-full">
      <div className="relative h-[31px]">
        {EVENTS.map((event) => (
          <EventMark key={event.label} event={event} progress={progress} />
        ))}
        <div className="absolute inset-x-0 top-[28px] h-px" style={{ background: CREAM, opacity: 0.22 }} />
        <motion.div
          className="absolute inset-x-0 top-[28px] h-px origin-left"
          style={{ background: CREAM, opacity: 0.8, scaleX: flown }}
        />
        <motion.div className="absolute inset-x-0 top-[28px]" style={{ x: marker }}>
          <span className="absolute -left-[2.5px] -top-[2px] block h-[5px] w-[5px] rounded-full" style={{ background: CREAM }} />
        </motion.div>
      </div>

      <div className="relative mt-1 h-[2px]">
        {phases.map((phase) => (
          <span
            key={phase.index}
            className="absolute inset-y-0"
            style={{ left: pct(phase.from), width: pct(phase.to - phase.from), background: phase.color }}
          />
        ))}
      </div>

      <div className="relative mt-1.5 h-[14px] text-[10px] leading-[14px] sm:text-[11px]" style={{ fontFamily: BODY_FONT }}>
        {phases.map((phase) => (
          <span
            key={phase.index}
            className="absolute top-0 whitespace-nowrap"
            style={{ left: pct(phase.from), color: phase.color }}
          >
            <span className="mr-1.5 hidden lg:inline" style={{ fontFamily: EL_FONT.mono }}>
              0{phase.index + 1}
            </span>
            {RFW_PROCESS[phase.index].titleTh}
          </span>
        ))}
        <span className="absolute right-0 top-0 whitespace-nowrap" style={{ color: EL.flame, fontFamily: EL_FONT.mono }}>
          Demo Day
        </span>
      </div>

      {(start || demo) && (
        <div
          className="relative mt-0.5 h-[13px] text-[10px] leading-[13px]"
          style={{ fontFamily: BODY_FONT, color: CREAM, opacity: 0.55 }}
        >
          {start && <span className="absolute left-0 top-0 whitespace-nowrap">{start}</span>}
          {demo && <span className="absolute right-0 top-0 whitespace-nowrap">{demo}</span>}
        </div>
      )}
    </div>
  );
}

/** A 270 degree arc, open at the bottom, in a 64 unit box. */
const ARC = "M12.2 51.8 A28 28 0 1 1 51.8 51.8";

function Gauge({
  value,
  max,
  label,
  unit,
  format,
}: {
  value: MotionValue<number>;
  max: number;
  label: string;
  unit: string;
  format: (v: number) => string;
}) {
  const fill = useTransform(value, (v) => Math.min(1, Math.max(0, v / max)));
  const text = useTransform(value, format);
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-16 w-16 lg:h-[72px] lg:w-[72px]">
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" fill="none">
          <path d={ARC} stroke={CREAM} strokeOpacity="0.2" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <motion.path
            d={ARC}
            stroke={CREAM}
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            style={{ pathLength: fill }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-1" style={{ fontFamily: EL_FONT.mono }}>
          <motion.span className="text-[12px] leading-none tabular-nums lg:text-[13px]" style={{ color: CREAM }}>
            {text}
          </motion.span>
          <span className="mt-1 text-[7px] leading-none tracking-[0.08em]" style={{ color: CREAM, opacity: 0.5 }}>
            {unit}
          </span>
        </div>
      </div>
      <span className="-mt-1 text-[9px] leading-none tracking-[0.08em]" style={{ color: CREAM, opacity: 0.6, fontFamily: EL_FONT.mono }}>
        {label}
      </span>
    </div>
  );
}

const kmh = (v: number) => Math.round(v).toLocaleString("en-US");
const km = (v: number) => v.toFixed(1);

function Telemetry({ progress }: { progress: MotionValue<number> }) {
  const speed = useTransform(progress, SPEED_AT, SPEED_KMH);
  const altitude = useTransform(progress, ALT_AT, ALT_KM);
  return (
    <div className="hidden flex-col items-start gap-2 justify-self-start sm:flex">
      <div className="flex gap-3 lg:gap-4">
        <Gauge value={speed} max={SPEED_KMH[SPEED_KMH.length - 1]} label="SPEED" unit="KM/H" format={kmh} />
        <Gauge value={altitude} max={ALT_KM[ALT_KM.length - 1]} label="ALTITUDE" unit="KM" format={km} />
      </div>
      <span className="text-[8px] leading-none tracking-[0.1em]" style={{ color: CREAM, opacity: 0.4, fontFamily: EL_FONT.mono }}>
        TELEMETRY FROM APOLLO 11, 16 JUL 1969
      </span>
    </div>
  );
}

/**
 * Mount inside the sticky stage, after the chapter text so it paints on top.
 * It sits 3.5rem up from the bottom, clear of the progress line and the
 * "ดูเป็นรายการ" button.
 */
export function LaunchHud({ progress }: { progress: MotionValue<number> }) {
  const opacity = useTransform(progress, SHOW_AT, SHOW);
  const visibility = useTransform(opacity, (o) => (o > 0 ? "visible" : "hidden"));
  const clock = useTransform(progress, clockAt);
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-10 bottom-14 hidden select-none sm:block"
      style={{ opacity, visibility }}
    >
      <div className="grid items-end gap-8 sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[1fr_minmax(0,520px)_1fr]">
        <Telemetry progress={progress} />
        <div className="flex w-full flex-col items-center sm:max-w-[520px] sm:justify-self-center">
          <motion.p
            className="mb-2 text-[15px] leading-none tracking-[0.04em] tabular-nums sm:text-[18px] lg:text-xl"
            style={{ color: CREAM, fontFamily: EL_FONT.mono }}
          >
            {clock}
          </motion.p>
          <Timeline progress={progress} />
        </div>
      </div>
    </motion.div>
  );
}
