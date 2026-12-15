"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
  type Transition,
} from "framer-motion";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { RFW_PROCESS } from "../journey";
import { CHECK_RUNS, activeCheck, checkState, type CheckState } from "./checks";

/**
 * Stage 1's live checks ("Test viability") as one monitor. It shows the check
 * that is running (activeCheck) and reacts to its state:
 *   pending   standby, before the first check: the five checks queued as
 *             dim thumbnails of their graphics, and check 1 arming, its bar
 *             filling with the scroll until the run starts
 *   checking  the graphic draws itself in while a scan line sweeps
 *   failed    the graphic jolts and dims under a red cross; the retry redraws it
 *   passed    a cyan tick in the corner once the graphic has finished drawing
 *
 * The five graphics share the stroke weights and colours of the stage 2
 * console graphics in ./MissionControl, so all ten read as one set. Every
 * animation is time based and starts on a state change; scrolling itself
 * only re-renders when the check or its state changes.
 */

const INK = "#03040b";
const CREAM = "#faf8f4";
const CYAN = EL.toxicCyan;
const GOLD = EL.flameCore;
const RED = "#ff6b5a";

const CHECKS = RFW_PROCESS[0].checks;
const COUNT = CHECKS.length;

/** The chapter (and this screen) comes in at p 0.235; check 1 arms from there until its run starts. */
const ARM_FROM = 0.235;

/** Every graphic finishes drawing within this time; the pass stamp waits for it. */
const DRAW_MS = 1250;

/**
 * For a check that fails once, the progress where its retry starts. Found by
 * walking checkState, so it follows any change to the timings in ./checks.
 */
const RETRY_AT: (number | null)[] = Array.from({ length: COUNT }, (_, i) => {
  const run = CHECK_RUNS[0];
  if (!run.fails.includes(i)) return null;
  const start = run.start + i * run.step;
  let failed = false;
  for (let k = 0; k <= 400; k++) {
    const q = start + (run.step * k) / 400;
    if (checkState(q, 0, i) === "failed") failed = true;
    else if (failed) return q;
  }
  return null;
});

type View = { i: number; state: CheckState; attempt: number };

function viewAt(p: number): View {
  const i = activeCheck(p, 0, COUNT);
  const retry = RETRY_AT[i];
  return { i, state: checkState(p, 0, i), attempt: retry !== null && p >= retry ? 1 : 0 };
}

const stroke = { vectorEffect: "non-scaling-stroke" as const, strokeWidth: 1 };

type DrawProps = { instant: boolean };

function timing(instant: boolean, delay: number, duration: number, ease: Transition["ease"] = "easeOut"): Transition {
  return instant ? { duration: 0 } : { delay, duration, ease };
}

/** 0 · Real unmet need: a crowd, and one by one the people who have the problem. */
const COLS = 10;
const PEOPLE = Array.from({ length: COLS * 4 }, (_, k) => ({
  k,
  col: k % COLS,
  x: 8 + (k % COLS) * 11.6,
  y: 9 + Math.floor(k / COLS) * 14,
}));
/** A fixed shuffle: which people light up, and in what order. */
const LIT_ORDER = (() => {
  const idx = PEOPLE.map((person) => person.k);
  let seed = 11;
  for (let i = idx.length - 1; i > 0; i--) {
    seed = (seed * 9301 + 49297) % 233280;
    const j = Math.floor((seed / 233280) * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return new Map(idx.slice(0, 26).map((k, order) => [k, order]));
})();

function Person({ x, y, head }: { x: number; y: number; head: string }) {
  return (
    <>
      <circle cx={x} cy={y - 3} r="1.6" fill={head} {...stroke} />
      <path d={`M${x - 3.2} ${y + 3.6} q0 -4.6 3.2 -4.6 q3.2 0 3.2 4.6`} fill="none" {...stroke} />
    </>
  );
}

function NeedGraphic({ instant }: DrawProps) {
  return (
    <svg viewBox="0 0 120 60" className="block h-full w-full" fill="none">
      {PEOPLE.map(({ k, col, x, y }) => (
        <motion.g
          key={k}
          stroke={CREAM}
          strokeOpacity="0.3"
          initial={instant ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={timing(instant, col * 0.03, 0.2)}
        >
          <Person x={x} y={y} head="none" />
        </motion.g>
      ))}
      {PEOPLE.filter(({ k }) => LIT_ORDER.has(k)).map(({ k, x, y }) => (
        <motion.g
          key={`lit${k}`}
          stroke={CYAN}
          initial={instant ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={timing(instant, 0.38 + (LIT_ORDER.get(k) ?? 0) * 0.026, 0.12)}
        >
          <Person x={x} y={y} head={CYAN} />
        </motion.g>
      ))}
    </svg>
  );
}

/** 1 · Big market: total, serviceable and obtainable market, drawn from the outside in. */
const HUB = { x: 44, y: 30 };
const RINGS = [
  { r: 26, tag: "TAM", y: 10, color: CREAM, opacity: 0.4 },
  { r: 17, tag: "SAM", y: 22, color: CREAM, opacity: 0.6 },
  { r: 9, tag: "SOM", y: 34, color: CYAN, opacity: 1 },
].map((ring) => ({ ...ring, x: HUB.x + Math.sqrt(ring.r ** 2 - (ring.y - HUB.y) ** 2) }));

function MarketGraphic({ instant }: DrawProps) {
  return (
    <svg viewBox="0 0 120 60" className="block h-full w-full" fill="none">
      <motion.circle
        cx={HUB.x}
        cy={HUB.y}
        r={RINGS[2].r}
        fill={CYAN}
        fillOpacity="0.16"
        initial={instant ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={timing(instant, 0.85, 0.25)}
      />
      {RINGS.map((ring, i) => (
        <g key={ring.tag}>
          <motion.circle
            cx={HUB.x}
            cy={HUB.y}
            r={ring.r}
            transform={`rotate(-90 ${HUB.x} ${HUB.y})`}
            stroke={ring.color}
            strokeOpacity={ring.opacity}
            initial={instant ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={timing(instant, i * 0.22, 0.5, "easeInOut")}
            {...stroke}
          />
          <motion.line
            x1={ring.x}
            y1={ring.y}
            x2="86"
            y2={ring.y}
            stroke={CREAM}
            strokeOpacity="0.3"
            initial={instant ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={timing(instant, 0.6 + i * 0.12, 0.25)}
            {...stroke}
          />
          <motion.g initial={instant ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={timing(instant, 0.75 + i * 0.12, 0.2)}>
            <circle cx={ring.x} cy={ring.y} r="0.8" fill={ring.color} fillOpacity={ring.opacity} />
            <text
              x="89"
              y={ring.y}
              dominantBaseline="middle"
              fontSize="4.4"
              fill={i === 2 ? CYAN : CREAM}
              fillOpacity={i === 2 ? 1 : 0.6}
              style={{ fontFamily: EL_FONT.mono, letterSpacing: "0.04em" }}
            >
              {ring.tag}
            </text>
          </motion.g>
        </g>
      ))}
    </svg>
  );
}

/** 2 · Weak competition: positioning axes, rivals crowding one corner, ours in the open one. */
const RIVALS: [number, number][] = [
  [24, 44], [31, 39], [36, 47], [28, 51], [42, 42], [20, 37], [39, 53], [47, 48],
];
const OURS = { x: 86, y: 15 };

function CompetitionGraphic({ instant }: DrawProps) {
  return (
    <svg viewBox="0 0 120 60" className="block h-full w-full" fill="none">
      <motion.line
        x1="10" y1="30" x2="110" y2="30"
        stroke={CREAM}
        strokeOpacity="0.4"
        initial={instant ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={timing(instant, 0, 0.4)}
        {...stroke}
      />
      <motion.line
        x1="60" y1="56" x2="60" y2="4"
        stroke={CREAM}
        strokeOpacity="0.4"
        initial={instant ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={timing(instant, 0.1, 0.4)}
        {...stroke}
      />
      {RIVALS.map(([x, y], i) => (
        <motion.circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r="1.7"
          fill={EL.aetherGrey}
          initial={instant ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={timing(instant, 0.35 + i * 0.045, 0.15)}
        />
      ))}
      <motion.circle
        cx={OURS.x}
        cy={OURS.y}
        r="2.4"
        fill={GOLD}
        initial={instant ? false : { opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={timing(instant, 0.75, 0.3, [0.2, 0.8, 0.3, 1])}
      />
      <motion.circle
        cx={OURS.x}
        cy={OURS.y}
        r="5.5"
        stroke={GOLD}
        strokeOpacity="0.55"
        transform={`rotate(-90 ${OURS.x} ${OURS.y})`}
        initial={instant ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={timing(instant, 1, 0.25)}
        {...stroke}
      />
    </svg>
  );
}

/** 3 · Underserved segment: a row of segments, one slot nobody fills, outlined. */
const SLOT_X = (k: number) => 9 + k * 13.2;
const BARS: [number, number][] = [
  [0, 26], [1, 34], [2, 20], [3, 38], [4, 30], [6, 24], [7, 33],
];
const GAP_SLOT = 5;
const BASE_Y = 53;

function SegmentGraphic({ instant }: DrawProps) {
  const gx = SLOT_X(GAP_SLOT);
  return (
    <svg viewBox="0 0 120 60" className="block h-full w-full" fill="none">
      <motion.line
        x1="5" y1={BASE_Y} x2="115" y2={BASE_Y}
        stroke={CREAM}
        strokeOpacity="0.35"
        initial={instant ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={timing(instant, 0, 0.3)}
        {...stroke}
      />
      {BARS.map(([k, h], i) => (
        <motion.rect
          key={k}
          x={SLOT_X(k)}
          y={BASE_Y - h}
          width="10"
          height={h}
          fill={CREAM}
          fillOpacity="0.12"
          stroke={CREAM}
          strokeOpacity="0.45"
          style={{ originY: 1 }}
          initial={instant ? false : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={timing(instant, 0.15 + i * 0.06, 0.3)}
          {...stroke}
        />
      ))}
      <motion.rect
        x={gx}
        y={BASE_Y - 40}
        width="10"
        height="40"
        fill={CYAN}
        fillOpacity="0.14"
        initial={instant ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={timing(instant, 1.05, 0.2)}
      />
      <motion.rect
        x={gx}
        y={BASE_Y - 40}
        width="10"
        height="40"
        stroke={CYAN}
        initial={instant ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={timing(instant, 0.8, 0.35, "easeInOut")}
        {...stroke}
      />
      <motion.path
        d={`M${gx + 2} 5.5 l3 3.5 l3 -3.5`}
        stroke={CYAN}
        initial={instant ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={timing(instant, 1.05, 0.2)}
        {...stroke}
      />
    </svg>
  );
}

/** 4 · Clear value proposition: one sentence types in, then locks. */
const WORDS = [12, 7, 16, 9, 13, 6, 15, 3];
const WORD_GAP = 2.6;
const LINE_W = WORDS.reduce((sum, w) => sum + w, 0) + WORD_GAP * (WORDS.length - 1);
const LINE_X = (120 - LINE_W) / 2;
const WORD_X = WORDS.map((_, i) => LINE_X + WORDS.slice(0, i).reduce((sum, w) => sum + w + WORD_GAP, 0));
const TYPE_S = 0.75;

function ValueGraphic({ instant }: DrawProps) {
  const clip = useId();
  return (
    <svg viewBox="0 0 120 60" className="block h-full w-full" fill="none">
      <defs>
        <clipPath id={clip}>
          <motion.rect
            x={LINE_X - 1}
            y="20"
            width={LINE_W + 2}
            height="20"
            style={{ originX: 0 }}
            initial={instant ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={timing(instant, 0.1, TYPE_S, "linear")}
          />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        {WORDS.map((w, i) => (
          <motion.rect
            key={i}
            x={WORD_X[i]}
            y="27"
            width={w}
            height="6"
            initial={instant ? false : { fill: CREAM, fillOpacity: 0.5 }}
            animate={{ fill: CYAN, fillOpacity: 0.9 }}
            transition={timing(instant, 0.9, 0.2)}
          />
        ))}
      </g>
      <motion.line
        x1="0" y1="25" x2="0" y2="35"
        stroke={CREAM}
        initial={instant ? false : { x: LINE_X, opacity: 1 }}
        animate={{ x: LINE_X + LINE_W + 1.2, opacity: [1, 1, 0] }}
        transition={
          instant
            ? { duration: 0 }
            : {
                x: { delay: 0.1, duration: TYPE_S, ease: "linear" },
                opacity: { delay: 0.1, duration: TYPE_S + 0.15, times: [0, 0.85, 1] },
              }
        }
        {...stroke}
      />
      <motion.rect
        x={LINE_X - 4}
        y="22"
        width={LINE_W + 8}
        height="16"
        stroke={CYAN}
        strokeOpacity="0.7"
        initial={instant ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={timing(instant, 0.95, 0.3, "easeInOut")}
        {...stroke}
      />
    </svg>
  );
}

const GRAPHICS = [NeedGraphic, MarketGraphic, CompetitionGraphic, SegmentGraphic, ValueGraphic];

function Stamp({ kind, instant }: { kind: "passed" | "failed"; instant: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 18 18"
      className="absolute right-[4%] top-[6%] h-4 w-4 sm:h-[18px] sm:w-[18px]"
      initial={instant ? false : { opacity: 0, scale: 1.4 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={timing(instant, 0, 0.16)}
    >
      <rect width="18" height="18" fill={kind === "passed" ? CYAN : RED} />
      <path
        d={kind === "passed" ? "M4.6 9.4 l3 3 l5.8 -6.8" : "M5.5 5.5 L12.5 12.5 M12.5 5.5 L5.5 12.5"}
        stroke={INK}
        strokeWidth="1.8"
        fill="none"
      />
    </motion.svg>
  );
}

/**
 * Before the first check: the five queued as small, dim thumbnails of their
 * graphics (fully drawn, no motion), numbered, with check 1 outlined and its
 * arming bar filling with the scroll up to the moment the run starts.
 */
function Standby({ progress }: { progress: MotionValue<number> }) {
  const arm = useTransform(progress, [ARM_FROM, CHECK_RUNS[0].start], [0, 1]);
  return (
    <div className="absolute inset-x-[5%] bottom-[7%] top-[6%] flex flex-col" style={{ fontFamily: EL_FONT.mono }}>
      <p className="flex items-baseline justify-between whitespace-nowrap text-[9px] uppercase leading-none tracking-[0.08em] sm:text-[10px]">
        <span style={{ color: CREAM, opacity: 0.5 }}>{COUNT} checks queued</span>
        <span style={{ color: CREAM, opacity: 0.5 }}>0/{COUNT}</span>
      </p>
      <div className="mt-auto grid grid-cols-5 gap-1.5 sm:gap-2">
        {GRAPHICS.map((Graphic, i) => (
          <div key={i} className="flex flex-col gap-1">
            <div
              className="relative aspect-[2/1] p-[2px]"
              style={{ boxShadow: `inset 0 0 0 1px ${i === 0 ? `${CYAN}b3` : `${CREAM}1f`}` }}
            >
              <div className="h-full w-full" style={{ opacity: i === 0 ? 0.55 : 0.22 }}>
                <Graphic instant />
              </div>
            </div>
            <span className="text-[8px] leading-none sm:text-[9px]" style={{ color: i === 0 ? CYAN : CREAM, opacity: i === 0 ? 1 : 0.4 }}>
              {i + 1}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-auto">
        <p className="flex items-baseline justify-between whitespace-nowrap text-[8px] uppercase leading-none tracking-[0.08em] sm:text-[9px]">
          <span style={{ color: CYAN }}>Arming check 1</span>
          <span className="truncate pl-2" style={{ color: CREAM, opacity: 0.5 }}>
            {CHECKS[0].en}
          </span>
        </p>
        <div className="relative mt-1.5 h-px" style={{ background: `${CREAM}24` }}>
          <motion.div className="absolute inset-0 origin-left" style={{ background: CYAN, scaleX: arm }} />
        </div>
      </div>
    </div>
  );
}

/** Size it with `className` if needed; by default 232, 272 and 320 px wide (phones, sm, lg). */
export function CheckScreen({ progress, className = "" }: { progress: MotionValue<number>; className?: string }) {
  const instant = useReducedMotion() ?? false;
  const [view, setView] = useState<View>(() => viewAt(progress.get()));
  const viewRef = useRef(view);
  const [drawnKey, setDrawnKey] = useState<string | null>(null);

  useMotionValueEvent(progress, "change", (p) => {
    const next = viewAt(p);
    const cur = viewRef.current;
    if (next.i === cur.i && next.state === cur.state && next.attempt === cur.attempt) return;
    viewRef.current = next;
    setView(next);
    if (next.state === "pending") setDrawnKey(null);
  });

  const live = view.state !== "pending";
  const runKey = `${view.i}-${view.attempt}`;
  useEffect(() => {
    if (!live) return;
    const id = window.setTimeout(() => setDrawnKey(runKey), instant ? 0 : DRAW_MS);
    return () => window.clearTimeout(id);
  }, [live, runKey, instant]);

  const failed = view.state === "failed";
  const drawn = instant || drawnKey === runKey;
  const Graphic = GRAPHICS[view.i];

  return (
    <div
      aria-hidden="true"
      className={`relative aspect-[32/19] w-[232px] overflow-hidden border-[3px] border-[#0d1120] sm:w-[272px] lg:w-[320px] ${className}`}
      style={{
        background: [
          `linear-gradient(${CREAM}0a 1px, transparent 1px) 0 0 / 16px 16px`,
          `linear-gradient(90deg, ${CREAM}0a 1px, transparent 1px) 0 0 / 16px 16px`,
          "linear-gradient(180deg, #08101d 0%, #050a14 100%)",
        ].join(", "),
        boxShadow: `0 0 0 1px ${CREAM}14`,
      }}
    >
      {!live && <Standby progress={progress} />}
      {live && (
        <>
          <p
            className="absolute left-[5%] top-[6%] whitespace-nowrap text-[9px] uppercase leading-none tracking-[0.08em] sm:text-[10px]"
            style={{ fontFamily: EL_FONT.mono }}
          >
            <span style={{ color: CREAM, opacity: 0.5 }}>
              Check {view.i + 1}/{COUNT}
            </span>
            <span className="ml-2" style={{ color: CREAM }}>
              {CHECKS[view.i].en}
            </span>
          </p>
          <motion.div
            className="absolute inset-x-[5%] bottom-[7%] top-[20%]"
            animate={failed ? { opacity: 0.28, x: instant ? 0 : [0, -7, 6, -4, 3, 0] } : { opacity: 1, x: 0 }}
            transition={instant ? { duration: 0 } : { opacity: { duration: 0.2 }, x: { duration: 0.34, ease: "easeOut" } }}
          >
            <Graphic key={runKey} instant={instant} />
          </motion.div>
          {failed && <Stamp key="failed" kind="failed" instant={instant} />}
          {view.state === "passed" && drawn && <Stamp key="passed" kind="passed" instant={instant} />}
        </>
      )}
      {view.state === "checking" && !instant && (
        <motion.div
          className="pointer-events-none absolute inset-x-0 top-0 h-full"
          initial={{ y: "-100%" }}
          animate={{ y: "0%" }}
          transition={{ duration: 1.6, ease: "linear", repeat: Infinity }}
        >
          <div className="absolute inset-x-0 bottom-0 h-px" style={{ background: CYAN, opacity: 0.45 }} />
        </motion.div>
      )}
    </div>
  );
}
