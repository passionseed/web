"use client";

import { useId } from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { RFW } from "../facts";
import { BODY_FONT, PRIMARY_BUTTON } from "../parts";
import { deadlineLine } from "../RfwHero";
import { PSeed, idleFrame, usePseedBeat, useRevealPast, type PseedFrame, type PseedStep } from "./MissionControl";
import { RECT_CLASS, STAGE_SCREEN, rectVars } from "./sceneRects";

/**
 * Shot 6, "Demo Day": the rocket canvas becomes the big screen on a stage. An
 * audience of P'Seeds watches from the dark, seen from behind; one P'Seed
 * presents beside the screen. DemoDayBack sits behind the canvas (back wall,
 * lighting truss and beams, stage floor, the screen's bezel); DemoDayFront
 * sits in front (presenter, audience, and the apply button with the deadline).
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

// ---------------------------------------------------------------------------
// Behind the canvas.

/** The lighting truss across the top, its lamps, and their beams. */
function Rig({ floor, lamps, className }: { floor: number; lamps: [number, number][]; className: string }) {
  const id = useId();
  return (
    <svg className={`absolute inset-0 h-full w-full ${className}`} viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={GOLD} stopOpacity="0.16" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0.03" />
        </linearGradient>
        <radialGradient id={`${id}p`}>
          <stop offset="0" stopColor={GOLD} stopOpacity="0.2" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
      </defs>
      {lamps.map(([from, to]) => (
        <g key={from}>
          <polygon points={`${from - 0.6},5.6 ${from + 0.6},5.6 ${to + 7},${floor} ${to - 7},${floor}`} fill={`url(#${id}b)`} />
          <ellipse cx={to} cy={floor} rx="8" ry="2.2" fill={`url(#${id}p)`} />
        </g>
      ))}
      {/* The truss: two rails and the zigzag between them. */}
      <line x1="0" y1="2.4" x2="100" y2="2.4" stroke={CREAM} strokeOpacity="0.22" vectorEffect="non-scaling-stroke" />
      <line x1="0" y1="4.4" x2="100" y2="4.4" stroke={CREAM} strokeOpacity="0.22" vectorEffect="non-scaling-stroke" />
      <polyline
        points={Array.from({ length: 51 }, (_, i) => `${i * 2},${i % 2 ? 4.4 : 2.4}`).join(" ")}
        fill="none"
        stroke={CREAM}
        strokeOpacity="0.12"
        vectorEffect="non-scaling-stroke"
      />
      {lamps.map(([from]) => (
        <rect key={from} x={from - 0.9} y="4.4" width="1.8" height="1.4" fill="#1a1c26" stroke={GOLD} strokeOpacity="0.5" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/** The stage floor in perspective, its front lip and the fascia under it. */
function Floor({ back, lip, face, className }: { back: number; lip: number; face: number; className: string }) {
  const id = useId();
  return (
    <svg className={`absolute inset-0 h-full w-full ${className}`} viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d0e17" />
          <stop offset="1" stopColor="#1a1b28" />
        </linearGradient>
      </defs>
      <polygon points={`3,${back} 97,${back} 103,${lip} -3,${lip}`} fill={`url(#${id}f)`} />
      <line x1="-3" y1={lip} x2="103" y2={lip} stroke={GOLD} strokeOpacity="0.35" vectorEffect="non-scaling-stroke" />
      <rect x="-3" y={lip} width="106" height={face - lip} fill="#06070c" />
      <rect x="-3" y={face} width="106" height={100 - face} fill="#020306" />
    </svg>
  );
}

/** Tiny footlights along the lip. */
function Footlights({ at, className }: { at: number; className: string }) {
  return (
    <div className={`absolute inset-x-[4%] flex justify-between ${className}`} style={{ top: `${at}%` }}>
      {Array.from({ length: 13 }, (_, i) => (
        <span key={i} className="block h-[2px] w-[6px] lg:w-[10px]" style={{ background: GOLD, opacity: 0.7 }} />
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
            `repeating-linear-gradient(90deg, transparent 0 13px, ${CREAM}06 13px 14px)`,
            "linear-gradient(180deg, #05060d 0%, #080912 55%, #04050a 100%)",
          ].join(", "),
        }}
      />
      <Floor {...FLOOR.narrow} className="lg:hidden" />
      <Floor {...FLOOR.wide} className="hidden lg:block" />
      <Footlights at={FLOOR.narrow.lip + 0.8} className="lg:hidden" />
      <Footlights at={FLOOR.wide.lip + 1} className="hidden lg:flex" />
      <motion.div className="absolute inset-0" style={{ opacity: beams }}>
        <Rig floor={FLOOR.narrow.back + 7} lamps={[[14, 12], [50, 50], [86, 84]]} className="lg:hidden" />
        <Rig floor={FLOOR.wide.back + 6} lamps={[[16, 15], [50, 50], [84, 81]]} className="hidden lg:block" />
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
/** Everyone cheers once the button is up. */
const CHEER_LOOP = loop([["cheer", 4], ["idle", 2], ["cheer", 3], ["idle", 5]]);

function cheerFrame(beat: number, offset: number): PseedFrame {
  if (beat < 0) return "idle";
  return CHEER_LOOP[(beat + offset) % CHEER_LOOP.length];
}

type Row = {
  /** Seats below 1024px and from 1024px up; the edge seats run off the stage. */
  narrow: number;
  wide: number;
  step: PseedStep;
  wideStep: PseedStep;
  /** Row position and seat width, as classes for both breakpoints. */
  place: string;
  seat: string;
  /** Closer rows sit darker. */
  dim: number;
  back: string;
};

/**
 * Back to front. Seat backs cover everything below the flames, so the crowd
 * reads as seen from behind without redrawing P'Seed.
 */
const ROWS: Row[] = [
  { narrow: 9, wide: 17, step: 1, wideStep: 2, place: "top-[72%] lg:top-[76%]", seat: "w-[44px] lg:w-[86px]", dim: 0.55, back: "#0b0c15" },
  { narrow: 6, wide: 12, step: 2, wideStep: 3, place: "top-[77%] lg:top-[81.5%]", seat: "w-[78px] lg:w-[124px]", dim: 0.45, back: "#080910" },
  { narrow: 4, wide: 9, step: 3, wideStep: 4, place: "top-[86%] lg:top-[89%]", seat: "w-[118px] lg:w-[168px]", dim: 0.36, back: "#05060b" },
];

/** Stage light catching the tops of their flames. */
const CROWD_LIGHT = `linear-gradient(180deg, ${GOLD}55 0%, transparent 30%)`;

function Audience({ beat, cheering }: { beat: number; cheering: boolean }) {
  return (
    <>
      {ROWS.map((row, r) => {
        const seats = Math.max(row.narrow, row.wide);
        return (
          <div key={r} className={`absolute inset-x-0 flex justify-center ${row.place}`}>
            {Array.from({ length: seats }, (_, i) => {
              const offset = (i * 7 + r * 11) % 23;
              const frame = cheering ? cheerFrame(beat, offset) : idleFrame(beat, offset * 2);
              const hop = cheering && frame === "cheer" ? -row.step * 2 : 0;
              const show = `${i < row.narrow ? "flex" : "hidden"} ${i < row.wide ? "lg:flex" : "lg:hidden"}`;
              return (
                <div key={i} className={`relative shrink-0 justify-center ${row.seat} ${show}`}>
                  <PSeed
                    frame={frame}
                    step={row.step}
                    wideStep={row.wideStep}
                    dim={row.dim}
                    light={CROWD_LIGHT}
                    style={{ transform: `translateY(${hop}px)`, transition: "transform 120ms ease-out" }}
                  />
                  {/* The seat back in front of them. */}
                  <span
                    className="absolute inset-x-[2px] top-[34%] block h-[200%] rounded-t-[7px] lg:inset-x-[3px] lg:rounded-t-[10px]"
                    style={{ background: row.back, boxShadow: `inset 0 1px 0 ${GOLD}1f` }}
                  />
                </div>
              );
            })}
          </div>
        );
      })}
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
      {/* The presenter, beside the screen, lit from above. */}
      <motion.div
        aria-hidden="true"
        className="absolute left-[76%] top-[calc(var(--rb)_-_4%)] lg:left-[77.5%] lg:top-[calc(var(--rbw)_-_9%)]"
        style={{ opacity: presenter }}
      >
        <PSeed
          frame={cheering ? cheerFrame(beat, 3) : talk}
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
        <a
          href="#apply"
          data-rfw-cta="demo_stage"
          tabIndex={ctaOn ? 0 : -1}
          className={`${PRIMARY_BUTTON} ${ctaOn ? "pointer-events-auto" : ""} !px-6 !py-3 !text-base lg:!px-7 lg:!py-4 lg:!text-lg`}
          style={{ fontFamily: BODY_FONT, fontWeight: 600 }}
        >
          สมัคร {RFW.name}
        </a>
        {deadline && (
          <p
            suppressHydrationWarning
            className="mt-3 text-center text-xs lg:text-sm"
            style={{ fontFamily: EL_FONT.mono, color: EL.flame }}
          >
            {deadline}
          </p>
        )}
      </motion.div>
    </div>
  );
}
