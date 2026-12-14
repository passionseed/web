"use client";

import { useRef, useState, type ReactNode } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { useReducedMotionSafe } from "@/components/hackathon/elemental/use-reduced-motion";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { RFW } from "../facts";
import { RFW_PROCESS } from "../journey";
import { BODY_FONT } from "../parts";
import { Capsule, Flame, PART, ROCKET_H, SeparationRing, StageOne, StageTwo } from "./RocketParts";

/**
 * The 4 weeks as a launch. The section pins one screen while the reader
 * scrolls through it:
 *   0  the team stacks the rocket: stage 1, stage 2, then the capsule
 *   1  stage 1 burns: test viability (five checks)
 *   2  ring of fire, stage 1 falls away, stage 2 burns: prepare for launch
 *   3  stage 2 drops, the capsule reaches orbit: Demo Day
 * The blue sky thins to space as it climbs. Readers who ask for less motion
 * get the stacked rocket and the same four chapters as a plain list.
 */

/** Scroll points (0..1 through the section) where each chapter starts. */
const CHAPTER_AT = [0, 0.2, 0.56, 0.87];

const pct = (part: keyof typeof PART, key: "y" | "h") => `${(PART[part][key] / ROCKET_H) * 100}%`;

function chapterOf(p: number): number {
  let index = 0;
  CHAPTER_AT.forEach((at, i) => {
    if (p >= at) index = i;
  });
  return index;
}

function Checks({ index }: { index: 0 | 1 }) {
  const phase = RFW_PROCESS[index];
  const color = index === 0 ? EL.toxicCyan : EL.flameCore;
  return (
    <ul className="mt-5 space-y-2 sm:space-y-3">
      {phase.checks.map((check) => (
        <li key={check.en} className="grid grid-cols-[0.75rem_1fr] items-baseline gap-3">
          <span aria-hidden="true" className="block h-2 w-2 border" style={{ borderColor: color }} />
          <span className="text-sm text-[#faf8f4] sm:text-base" style={{ fontFamily: BODY_FONT }}>
            {check.th}
            <span className="ml-2 text-[11px] text-[#e8e3d9]/60 sm:text-xs" style={{ fontFamily: EL_FONT.mono }}>
              {check.en}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Tag({ color, children }: { color: string; children: ReactNode }) {
  return (
    <p className="text-xs tracking-[0.06em]" style={{ fontFamily: EL_FONT.mono, color }}>
      {children}
    </p>
  );
}

function ChapterTitle({ children }: { children: ReactNode }) {
  return (
    <h3
      className="mt-2 text-[#faf8f4]"
      style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: "clamp(1.75rem, 4.4vw, 3.25rem)", lineHeight: 1.15 }}
    >
      {children}
    </h3>
  );
}

/** The four chapters, in order. */
function chapters(): ReactNode[] {
  const demo = RFW.demoDayOn ? formatThaiDate(RFW.demoDayOn) : null;
  return [
    <div key="assemble">
      <h2
        className="text-[#faf8f4]"
        style={{ fontFamily: EL_FONT.display, fontWeight: 200, fontSize: "clamp(2rem, 5vw, 3.75rem)", lineHeight: 1.12 }}
      >
        {RFW.weeks} สัปดาห์
        <span className="block italic" style={{ fontWeight: 300, color: EL.flameCore }}>
          จากผลงานในการแข่งขัน <span className="whitespace-nowrap">สู่ธุรกิจจริง</span>
        </span>
      </h2>
      <p className="mt-5 max-w-md text-base text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
        ผลงานที่ชนะมาแล้วคือจุดเริ่มต้น ทีมประกอบมันขึ้นเป็นจรวดทีละท่อน
      </p>
    </div>,
    <div key="viability">
      <Tag color={EL.toxicCyan}>01 · {RFW_PROCESS[0].titleEn}</Tag>
      <ChapterTitle>{RFW_PROCESS[0].titleTh}</ChapterTitle>
      <Checks index={0} />
    </div>,
    <div key="launch">
      <Tag color={EL.flameCore}>02 · {RFW_PROCESS[1].titleEn}</Tag>
      <ChapterTitle>{RFW_PROCESS[1].titleTh}</ChapterTitle>
      <Checks index={1} />
    </div>,
    <div key="demo">
      <Tag color={EL.flame}>03 · Demo Day</Tag>
      <ChapterTitle>ขึ้นเวที Demo Day</ChapterTitle>
      {demo && (
        <p className="mt-4 text-base text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
          นำเสนอผลงาน {demo}
        </p>
      )}
    </div>,
  ];
}

/** One stage of the stack, placed on the shared grid and moved by the scene. */
function Part({
  part,
  style,
  children,
}: {
  part: keyof typeof PART;
  style?: Record<string, MotionValue<number> | MotionValue<string> | string | number>;
  children: ReactNode;
}) {
  return (
    <motion.div className="absolute inset-x-0" style={{ top: pct(part, "y"), height: pct(part, "h"), ...style }}>
      {children}
    </motion.div>
  );
}

/** The stacked rocket on its own, for readers who asked for less motion. */
function StillRocket() {
  return (
    <div className="relative mx-auto aspect-[100/560] h-[60svh] max-h-[560px]">
      <Part part="capsule"><Capsule /></Part>
      <Part part="stage2"><StageTwo /></Part>
      <Part part="stage1"><StageOne /></Part>
    </div>
  );
}

export function RfwLaunch() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotionSafe();
  const [chapter, setChapter] = useState(0);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });
  useMotionValueEvent(p, "change", (v) => setChapter(chapterOf(v)));

  // Assembly: stage 1 rises into place, stage 2 lowers onto it, then the capsule.
  const s1In = useTransform(p, [0, 0.07], ["40%", "0%"]);
  const s1Fade = useTransform(p, [0, 0.05], [0, 1]);
  const s2In = useTransform(p, [0.04, 0.12], ["-140%", "0%"]);
  const s2Fade = useTransform(p, [0.04, 0.08], [0, 1]);
  const capIn = useTransform(p, [0.09, 0.17], ["-320%", "0%"]);
  const capFade = useTransform(p, [0.09, 0.13], [0, 1]);
  const labels = useTransform(p, [0.12, 0.16, 0.2, 0.24], [0, 1, 1, 0]);

  // Stage 1 burns, then falls away in a ring of fire.
  const flame1 = useTransform(p, [0.18, 0.24, 0.55, 0.57], [0, 1, 1, 0]);
  const s1Drop = useTransform(p, [0.56, 0.72], ["0%", "180%"]);
  const s1Tilt = useTransform(p, [0.56, 0.72], [0, 12]);
  const s1Gone = useTransform(p, [0.6, 0.72], [1, 0]);
  const ring1 = useTransform(p, [0.55, 0.6, 0.66], [0, 1, 0]);
  const ring1Size = useTransform(p, [0.55, 0.66], [0.4, 2.6]);

  // Stage 2 burns, then drops; the capsule coasts.
  const flame2 = useTransform(p, [0.58, 0.62, 0.86, 0.88], [0, 1, 1, 0]);
  const s2Drop = useTransform(p, [0.87, 0.98], ["0%", "170%"]);
  const s2Tilt = useTransform(p, [0.87, 0.98], [0, -10]);
  const s2Gone = useTransform(p, [0.9, 0.98], [1, 0]);
  const ring2 = useTransform(p, [0.86, 0.9, 0.95], [0, 1, 0]);
  const ring2Size = useTransform(p, [0.86, 0.95], [0.4, 2.2]);

  // The climb: the whole stack lifts a little; the sky thins to space; clouds and the ground fall away.
  const climb = useTransform(p, [0.2, 1], ["0%", "-10%"]);
  const sky = useTransform(p, [0.22, 0.8], [1, 0]);
  const ground = useTransform(p, [0.18, 0.42, 0.88, 1], ["0%", "70%", "70%", "12%"]);
  // In orbit the capsule glides down to the middle of the screen, over the planet.
  const capDrift = useTransform(p, [0.9, 1], ["0%", "150%"]);
  const capScale = useTransform(p, [0.9, 1], [1, 1.3]);
  const clouds = useTransform(p, [0.2, 0.62], ["-30%", "160%"]);
  const progress = useTransform(p, [0, 1], ["0%", "100%"]);

  const content = chapters();

  if (reduce) {
    return (
      <section className="border-t border-[#f3efe6]/15 py-20" data-rfw-section="process">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-10 lg:grid-cols-[1fr_auto]">
          <div className="space-y-14">{content}</div>
          <StillRocket />
        </div>
      </section>
    );
  }

  return (
    <section ref={ref} className="relative h-[520svh]" data-rfw-section="process">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* Atmosphere: deep blue over the page's space, thinning as the rocket climbs. */}
        <motion.div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            opacity: sky,
            background: "linear-gradient(180deg, #071233 0%, #0f2f8f 38%, #2f6bea 72%, #8fbaff 100%)",
          }}
        />
        <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ y: clouds, opacity: sky }}>
          {[
            ["8%", "12%", "38%"],
            ["58%", "30%", "46%"],
            ["20%", "52%", "30%"],
            ["66%", "70%", "36%"],
          ].map(([left, top, width]) => (
            <span
              key={left + top}
              className="absolute h-10 rounded-[50%] bg-white/25 blur-xl"
              style={{ left, top, width }}
            />
          ))}
        </motion.div>
        {/* The ground: the curve of the planet under the launch, dropping out of view. */}
        <motion.div
          aria-hidden="true"
          className="absolute -bottom-[62vw] left-1/2 h-[80vw] w-[140vw] rounded-[50%] lg:-bottom-[48vw] lg:h-[60vw] lg:w-[110vw]"
          style={{
            x: "-50%",
            y: ground,
            background:
              "radial-gradient(circle at 50% 0%, rgba(255,210,150,0.35), transparent 40%), radial-gradient(rgba(244,246,255,0.55) 1.2px, transparent 1.6px) 0 0 / 14px 14px, #0b1640",
            boxShadow: "0 -20px 60px rgba(127,180,255,0.35)",
          }}
        />

        <div className="relative mx-auto grid h-full max-w-6xl grid-rows-[auto_1fr] gap-4 px-5 pt-[9svh] sm:px-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-1 lg:items-center lg:gap-16 lg:pt-0">
          {/* Chapters share one cell and cross-fade. */}
          <div className="grid">
            {content.map((node, i) => (
              <div
                key={i}
                className="transition-[opacity,transform] duration-500 [grid-area:1/1]"
                style={{ opacity: chapter === i ? 1 : 0, transform: `translateY(${chapter === i ? 0 : chapter > i ? -16 : 16}px)` }}
                aria-hidden={chapter !== i}
              >
                {node}
              </div>
            ))}
          </div>

          <div className="flex items-end justify-center pb-[6svh] lg:items-center lg:pb-0">
            <motion.div className="relative aspect-[100/560] h-[40svh] lg:h-[70svh] lg:max-h-[640px]" style={{ y: climb }}>
              {/* Flames hang under the engines; stage 2's under its own end once stage 1 is gone. */}
              <motion.div
                className="absolute inset-x-[-6%] origin-top"
                style={{ top: "99%", height: "55%", scaleY: flame1, opacity: flame1, y: s1Drop }}
              >
                <Flame id="rk-f1" />
              </motion.div>
              <motion.div
                className="absolute inset-x-[10%] origin-top"
                style={{ top: pct("stage1", "y"), height: "40%", scaleY: flame2, opacity: flame2, y: s2Drop }}
              >
                <Flame id="rk-f2" hot={false} />
              </motion.div>

              <Part part="stage1" style={{ y: s1In, opacity: s1Fade }}>
                <motion.div className="h-full origin-top" style={{ y: s1Drop, rotate: s1Tilt, opacity: s1Gone }}>
                  <StageOne />
                </motion.div>
              </Part>
              <Part part="stage2" style={{ y: s2In, opacity: s2Fade }}>
                <motion.div className="h-full origin-top" style={{ y: s2Drop, rotate: s2Tilt, opacity: s2Gone }}>
                  <StageTwo />
                </motion.div>
              </Part>
              <Part part="capsule" style={{ y: capIn, opacity: capFade }}>
                <motion.div className="h-full" style={{ y: capDrift, scale: capScale }}>
                  <Capsule />
                </motion.div>
              </Part>

              {/* Rings of fire where the stages part. */}
              <motion.div
                aria-hidden="true"
                className="absolute left-1/2 h-[8%] w-[160%]"
                style={{ top: pct("stage1", "y"), x: "-50%", y: "-50%", opacity: ring1, scale: ring1Size }}
              >
                <SeparationRing />
              </motion.div>
              <motion.div
                aria-hidden="true"
                className="absolute left-1/2 h-[8%] w-[140%]"
                style={{ top: pct("stage2", "y"), x: "-50%", y: "-50%", opacity: ring2, scale: ring2Size }}
              >
                <SeparationRing />
              </motion.div>

              {/* While the team stacks it, each stage says which part of the 4 weeks it is. */}
              <motion.div aria-hidden="true" className="absolute left-full top-0 hidden h-full w-48 pl-4 sm:block" style={{ opacity: labels }}>
                {(
                  [
                    ["capsule", "Demo Day", EL.flame],
                    ["stage2", `02 · ${RFW_PROCESS[1].titleTh}`, EL.flameCore],
                    ["stage1", `01 · ${RFW_PROCESS[0].titleTh}`, EL.toxicCyan],
                  ] as const
                ).map(([part, label, color]) => (
                  <span
                    key={part}
                    className="absolute flex items-center gap-2 whitespace-nowrap text-xs"
                    style={{
                      top: `calc(${pct(part, "y")} + ${pct(part, "h")} / 2)`,
                      color,
                      fontFamily: BODY_FONT,
                    }}
                  >
                    <span className="block h-px w-6" style={{ backgroundColor: color }} />
                    {label}
                  </span>
                ))}
              </motion.div>
            </motion.div>
          </div>
        </div>

        <div aria-hidden="true" className="absolute inset-x-5 bottom-4 h-px bg-[#f3efe6]/15 sm:inset-x-10">
          <motion.div className="h-px bg-[#ffd57a]" style={{ width: progress }} />
        </div>
      </div>
    </section>
  );
}
