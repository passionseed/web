"use client";

import { useId } from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { RFW } from "../facts";
import { BODY_FONT, PRIMARY_BUTTON } from "../parts";
import { deadlineLine } from "../RfwHero";
import { PSeed, idleFrame, usePseedBeat, useRevealPast, type PseedFrame, type PseedStep } from "./MissionControl";
import type { PSeedOutfitId } from "./pseedOutfits";
import { RECT_CLASS, STAGE_SCREEN, rectVars } from "./sceneRects";

/**
 * Shot 6, "Demo Day": the rocket canvas becomes the big screen on a stage. An
 * audience of P'Seeds in fan outfits watches from the dark, seen from behind;
 * the host P'Seed presents beside the screen, in a spotlight. DemoDayBack
 * sits behind the canvas (back wall, lighting truss, beams through haze, the
 * stage floor, the screen's bezel); DemoDayFront sits in front (presenter,
 * audience, and the apply button with the deadline).
 *
 * `reveal` runs 0..1 as in MissionControl. The button only takes clicks and
 * focus once it has faded in (reveal > 0.8), and the room cheers from 0.9.
 */

const CREAM = "#faf8f4";
const GOLD = EL.flameCore;

/** Where things stand on the stage, in % of the stage height. */
const FLOOR = {
  narrow: { back: 53, lip: 68, face: 70.5 },
  wide: { back: 59, lip: 73, face: 76 },
};

/**
 * The lamps on the truss (x in % of the width) and where each lands on the
 * floor. The right one follows the presenter; the left one lights an empty
 * spot on the stage. The centre lamp is off: the screen is the light there.
 */
type Lamp = { x: number; to: number; at: number; spread: number; on: boolean };

const LAMPS: { narrow: Lamp[]; wide: Lamp[] } = {
  narrow: [
    { x: 14, to: 13, at: 60, spread: 8, on: true },
    { x: 50, to: 50, at: 60, spread: 0, on: false },
    { x: 86, to: 88, at: 54.4, spread: 8, on: true },
  ],
  wide: [
    { x: 16, to: 17, at: 66, spread: 6.5, on: true },
    { x: 50, to: 50, at: 66, spread: 0, on: false },
    { x: 84, to: 82, at: 64.6, spread: 6, on: true },
  ],
};

// ---------------------------------------------------------------------------
// Behind the canvas.

/**
 * The lighting truss and its lamps, and each lit lamp's beam through the haze:
 * soft-edged, brightest at the lens and thinning toward the floor, with a
 * brighter core, ending in a pool on the stage. `blur` is the edge softness in
 * viewBox units (x, y), set per layout so it is about 10px either way.
 */
function Rig({ lamps, blur, poolRy, className }: { lamps: Lamp[]; blur: string; poolRy: number; className: string }) {
  const id = useId();
  return (
    <svg className={`absolute inset-0 h-full w-full ${className}`} viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={GOLD} stopOpacity="0.2" />
          <stop offset="0.35" stopColor={GOLD} stopOpacity="0.07" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0.035" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={GOLD} stopOpacity="0.16" />
          <stop offset="0.5" stopColor={GOLD} stopOpacity="0.04" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0.02" />
        </linearGradient>
        <radialGradient id={`${id}p`}>
          <stop offset="0" stopColor={GOLD} stopOpacity="0.26" />
          <stop offset="0.55" stopColor={GOLD} stopOpacity="0.1" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}h`} x="-50%" y="-10%" width="200%" height="120%">
          <feGaussianBlur stdDeviation={blur} />
        </filter>
      </defs>
      <g filter={`url(#${id}h)`}>
        {lamps
          .filter((lamp) => lamp.on)
          .map(({ x, to, at, spread }) => (
            <g key={x}>
              <polygon points={`${x - 0.5},5.8 ${x + 0.5},5.8 ${to + spread},${at} ${to - spread},${at}`} fill={`url(#${id}b)`} />
              <polygon
                points={`${x - 0.2},5.8 ${x + 0.2},5.8 ${to + spread * 0.4},${at} ${to - spread * 0.4},${at}`}
                fill={`url(#${id}c)`}
              />
            </g>
          ))}
      </g>
      {lamps
        .filter((lamp) => lamp.on)
        .map(({ x, to, at, spread }) => (
          <ellipse key={x} cx={to} cy={at} rx={spread * 1.2} ry={poolRy} fill={`url(#${id}p)`} />
        ))}
      {/* The truss: two rails and the zigzag between them. */}
      <line x1="0" y1="2.4" x2="100" y2="2.4" stroke={CREAM} strokeOpacity="0.16" vectorEffect="non-scaling-stroke" />
      <line x1="0" y1="4.4" x2="100" y2="4.4" stroke={CREAM} strokeOpacity="0.16" vectorEffect="non-scaling-stroke" />
      <polyline
        points={Array.from({ length: 51 }, (_, i) => `${i * 2},${i % 2 ? 4.4 : 2.4}`).join(" ")}
        fill="none"
        stroke={CREAM}
        strokeOpacity="0.08"
        vectorEffect="non-scaling-stroke"
      />
      {lamps.map(({ x, on }) => (
        <g key={x}>
          <rect x={x - 0.9} y="4.4" width="1.8" height="1.4" fill="#101119" stroke={CREAM} strokeOpacity="0.14" vectorEffect="non-scaling-stroke" />
          {on && <ellipse cx={x} cy="5.8" rx="0.55" ry="0.22" fill={GOLD} fillOpacity="0.9" />}
        </g>
      ))}
    </svg>
  );
}

/** The stage floor in perspective (boards running to the back), its front lip and the fascia under it. */
function Floor({ back, lip, face, className }: { back: number; lip: number; face: number; className: string }) {
  const id = useId();
  const boards = Array.from({ length: 15 }, (_, i) => -3 + (i + 1) * (106 / 16));
  return (
    <svg className={`absolute inset-0 h-full w-full ${className}`} viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#08090f" />
          <stop offset="1" stopColor="#12131c" />
        </linearGradient>
      </defs>
      <polygon points={`3,${back} 97,${back} 103,${lip} -3,${lip}`} fill={`url(#${id}f)`} />
      {boards.map((x) => (
        <line
          key={x}
          x1={50 + (x - 50) * (94 / 106)}
          y1={back}
          x2={x}
          y2={lip}
          stroke={CREAM}
          strokeOpacity="0.03"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <line x1="-3" y1={lip} x2="103" y2={lip} stroke={GOLD} strokeOpacity="0.22" vectorEffect="non-scaling-stroke" />
      <rect x="-3" y={lip} width="106" height={face - lip} fill="#05060a" />
      <rect x="-3" y={face} width="106" height={100 - face} fill="#020305" />
    </svg>
  );
}

/** Small footlights along the lip, aimed up at the stage. */
function Footlights({ at, className }: { at: number; className: string }) {
  return (
    <div className={`absolute inset-x-[4%] flex justify-between ${className}`} style={{ top: `${at}%` }}>
      {Array.from({ length: 13 }, (_, i) => (
        <span key={i} className="block h-[2px] w-[6px] lg:w-[10px]" style={{ background: GOLD, opacity: 0.55 }} />
      ))}
    </div>
  );
}

export function DemoDayBack({ reveal }: { reveal: MotionValue<number> }) {
  const room = useTransform(reveal, [0, 0.3], [0, 1]);
  const beams = useTransform(reveal, [0.45, 0.9], [0, 1]);
  const bezel = useTransform(reveal, [0.6, 0.85], [0, 1]);
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ ...rectVars(STAGE_SCREEN), opacity: room }}
    >
      {/* The back wall: dark acoustic slats. */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            `repeating-linear-gradient(90deg, transparent 0 13px, ${CREAM}05 13px 14px)`,
            "linear-gradient(180deg, #040509 0%, #06070e 55%, #030408 100%)",
          ].join(", "),
        }}
      />
      <Floor {...FLOOR.narrow} className="lg:hidden" />
      <Floor {...FLOOR.wide} className="hidden lg:block" />
      <Footlights at={FLOOR.narrow.lip + 0.8} className="lg:hidden" />
      <Footlights at={FLOOR.wide.lip + 1} className="hidden lg:flex" />
      <motion.div className="absolute inset-0" style={{ opacity: beams }}>
        <Rig lamps={LAMPS.narrow} blur="2.4 1.2" poolRy={1.4} className="lg:hidden" />
        <Rig lamps={LAMPS.wide} blur="0.7 1.1" poolRy={2.2} className="hidden lg:block" />
      </motion.div>
      <motion.div className={RECT_CLASS} style={{ opacity: bezel }}>
        <div
          className="absolute -inset-[5px] border-[4px] border-[#0a0b12] lg:-inset-[7px] lg:border-[6px]"
          style={{ boxShadow: `0 0 0 1px ${CREAM}1c, inset 0 0 0 1px #000` }}
        />
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// In front of the canvas.

function loop(parts: [PseedFrame, number][]): PseedFrame[] {
  return parts.flatMap(([frame, beats]) => Array<PseedFrame>(beats).fill(frame));
}

/** The presenter talks into the mic, with pauses and a blink. */
const TALK_LOOP = loop([
  ["idle", 2], ["talk", 2], ["idle", 1], ["talk", 2], ["idle", 2], ["talk", 1], ["idle", 1], ["talk", 2],
  ["idle", 8], ["blink", 1], ["idle", 3], ["talk", 2], ["idle", 1], ["talk", 1], ["idle", 6], ["flick", 2], ["idle", 4],
]);

/**
 * Once the button is up the room cheers, but not as one: the keen ones cheer
 * on their own rhythm (three rhythms, each fan at its own offset), the rest
 * now and then.
 */
const KEEN_LOOPS = [
  loop([["cheer", 4], ["idle", 2], ["cheer", 3], ["idle", 5]]),
  loop([["cheer", 3], ["idle", 4], ["cheer", 2], ["idle", 8]]),
  loop([["cheer", 5], ["idle", 3], ["blink", 1], ["idle", 6]]),
];
const NOW_AND_THEN = loop([["cheer", 3], ["idle", 14], ["blink", 1], ["idle", 9]]);

function cheerLoopFrame(frames: PseedFrame[], beat: number, offset: number): PseedFrame {
  if (beat < 0) return "idle";
  return frames[(beat + offset) % frames.length];
}

/** A fixed hash, the same on the server and in every browser, so the crowd never reshuffles. */
function hash(n: number): number {
  let t = (n + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const FANS: PSeedOutfitId[] = ["fan-a", "fan-b", "fan-c"];

type Seat = {
  /** Centre, in % of the width. */
  x: number;
  outfit: PSeedOutfitId;
  offset: number;
  /** Cheering rhythm, or -1 for now and then. */
  keen: number;
  /** Sits one art pixel taller (never enough to show the eyes over the seat back). */
  lift: number;
  empty: boolean;
};

type Row = {
  /** The top edge of the row's seat backs, in % of the stage height. */
  top: number;
  step: PseedStep;
  /** Seats across the width; one more runs off each edge. */
  seats: number;
  /** Nearer rows sit darker, further from the stage's light. */
  dim: number;
  /** How much of the stage's light catches the tops of their heads. */
  rim: string;
  back: string;
  edge: string;
};

/**
 * Back to front. Rows shrink toward the stage, and seat backs cover everything
 * below the hats and flames, so the crowd reads as seen from behind without
 * redrawing P'Seed.
 */
const ROWS: { narrow: Row[]; wide: Row[] } = {
  narrow: [
    { top: 73, step: 1, seats: 9, dim: 0.55, rim: "66", back: "#0a0b13", edge: "26" },
    { top: 79, step: 2, seats: 5, dim: 0.42, rim: "4d", back: "#07080e", edge: "1a" },
    { top: 89, step: 3, seats: 3.5, dim: 0.3, rim: "38", back: "#040509", edge: "12" },
  ],
  wide: [
    { top: 77.5, step: 1, seats: 25, dim: 0.58, rim: "66", back: "#0a0b13", edge: "26" },
    { top: 81.5, step: 2, seats: 14, dim: 0.46, rim: "52", back: "#08090f", edge: "1f" },
    { top: 87, step: 3, seats: 9.5, dim: 0.36, rim: "40", back: "#05060b", edge: "16" },
    { top: 94.5, step: 4, seats: 7, dim: 0.26, rim: "30", back: "#030407", edge: "0f" },
  ],
};

/** Seats for one row: uneven gaps, a shifted start per row, the odd empty seat. */
function seatsFor(row: Row, r: number, salt: number): Seat[] {
  const gap = 100 / row.seats;
  const shift = (hash(salt + r * 31) - 0.5) * gap;
  const out: Seat[] = [];
  for (let i = -1; i <= Math.ceil(row.seats); i++) {
    const h = (k: number) => hash(salt * 1000 + r * 97 + i * 13 + k);
    out.push({
      x: (i + 0.5) * gap + shift + (h(1) - 0.5) * gap * 0.38,
      outfit: FANS[Math.floor(h(2) * FANS.length)],
      offset: Math.floor(h(3) * 40),
      keen: h(4) < 0.42 ? Math.floor(h(5) * KEEN_LOOPS.length) : -1,
      lift: h(6) < 0.4 ? 1 : 0,
      empty: h(7) < 0.07,
    });
  }
  return out;
}

const CROWD = {
  narrow: ROWS.narrow.map((row, r) => seatsFor(row, r, 1)),
  wide: ROWS.wide.map((row, r) => seatsFor(row, r, 2)),
};

function Fan({ seat, row, beat, cheering }: { seat: Seat; row: Row; beat: number; cheering: boolean }) {
  const size = row.step * 32;
  const frame = !cheering
    ? idleFrame(beat, seat.offset)
    : cheerLoopFrame(seat.keen >= 0 ? KEEN_LOOPS[seat.keen] : NOW_AND_THEN, beat, seat.offset);
  // Keen fans bounce an art pixel on a cheer; every offset is whole art pixels.
  const hop = seat.keen >= 0 && frame === "cheer" ? 1 : 0;
  // Seats touch their neighbours: as wide as the gap between them, never narrower than the fan.
  const seatWidth = `max(${size}px, ${(92 / row.seats).toFixed(2)}vw)`;
  const top = -Math.round(size * 0.34) - (seat.lift + hop) * row.step;
  return (
    <div className="absolute top-0" style={{ left: `${seat.x.toFixed(2)}%` }}>
      {!seat.empty && (
        <span className="absolute block" style={{ top, left: -size / 2 }}>
          <PSeed
            frame={frame}
            step={row.step}
            sheet={seat.outfit}
            dim={row.dim}
            light={`linear-gradient(180deg, ${GOLD}${row.rim} 0%, transparent 30%)`}
          />
        </span>
      )}
      {/* The seat back in front of them. */}
      <span
        className="absolute top-0 block h-[60vh] -translate-x-1/2"
        style={{
          width: seatWidth,
          borderRadius: `${Math.round(size * 0.14)}px ${Math.round(size * 0.14)}px 0 0`,
          background: row.back,
          boxShadow: `inset 0 1px 0 ${GOLD}${row.edge}`,
        }}
      />
    </div>
  );
}

function Audience({ beat, cheering }: { beat: number; cheering: boolean }) {
  return (
    <>
      {(["narrow", "wide"] as const).map((layout) =>
        ROWS[layout].map((row, r) => (
          <div
            key={`${layout}${r}`}
            className={`absolute inset-x-0 ${layout === "narrow" ? "lg:hidden" : "hidden lg:block"}`}
            style={{ top: `${row.top}%` }}
          >
            {CROWD[layout][r].map((seat, i) => (
              <Fan key={i} seat={seat} row={row} beat={beat} cheering={cheering} />
            ))}
          </div>
        )),
      )}
    </>
  );
}

export function DemoDayFront({ reveal }: { reveal: MotionValue<number> }) {
  const beat = usePseedBeat(reveal);
  const ctaOn = useRevealPast(reveal, 0.8);
  const cheering = useRevealPast(reveal, 0.9);
  const crowd = useTransform(reveal, [0, 0.35], [0, 1]);
  const crowdY = useTransform(reveal, [0, 0.7], ["45%", "0%"]);
  const presenter = useTransform(reveal, [0.5, 0.75], [0, 1]);
  const cta = useTransform(reveal, [0.78, 0.92], [0, 1]);
  const ctaY = useTransform(reveal, [0.78, 0.92], [14, 0]);
  const deadline = deadlineLine(new Date());
  const talk = beat < 0 ? "idle" : TALK_LOOP[beat % TALK_LOOP.length];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" style={rectVars(STAGE_SCREEN)}>
      {/*
        The presenter: the host with the mic, beside the screen, in the right
        lamp's pool. On phones it stands back by the screen's edge, clear of
        the button.
      */}
      <motion.div
        aria-hidden="true"
        className="absolute left-[80%] top-[calc(var(--rb)_-_6.5%)] lg:left-[77.5%] lg:top-[calc(var(--rbw)_-_9%)]"
        style={{ opacity: presenter }}
      >
        <PSeed
          frame={cheering ? cheerLoopFrame(KEEN_LOOPS[0], beat, 3) : talk}
          step={2}
          wideStep={4}
          light={`linear-gradient(180deg, ${GOLD}33 0%, transparent 45%)`}
        />
      </motion.div>

      <motion.div aria-hidden="true" className="absolute inset-0" style={{ opacity: crowd, y: crowdY }}>
        <Audience beat={beat} cheering={cheering} />
      </motion.div>

      <motion.div
        className="absolute inset-x-0 top-[calc(var(--rb)_+_3%)] flex flex-col items-center px-5 lg:top-[calc(var(--rbw)_+_3.2%)]"
        style={{ opacity: cta, y: ctaY }}
        aria-hidden={!ctaOn}
      >
        {/* The payoff, in the hero's own words. */}
        <p
          className="mb-4 max-w-md text-center text-[#faf8f4] lg:mb-5"
          style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: "clamp(1.25rem, 3.2vw, 2rem)", lineHeight: 1.25 }}
        >
          เอาผลงานนั้นไปทำให้เป็นธุรกิจจริง
        </p>
        <a
          href="#apply"
          data-rfw-cta="demo_stage"
          tabIndex={ctaOn ? 0 : -1}
          className={`${PRIMARY_BUTTON} ${ctaOn ? "pointer-events-auto" : ""} !px-6 !py-3 !text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffd57a] lg:!px-7 lg:!py-4 lg:!text-lg`}
          style={{ fontFamily: BODY_FONT, fontWeight: 600 }}
        >
          สมัคร {RFW.name}
        </a>
        {deadline && (
          <p
            suppressHydrationWarning
            className="mt-3 text-center text-xs lg:text-sm"
            style={{ fontFamily: EL_FONT.mono, color: EL.flameCore }}
          >
            {deadline}
          </p>
        )}
      </motion.div>
    </div>
  );
}
