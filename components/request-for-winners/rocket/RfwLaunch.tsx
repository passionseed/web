"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { RFW } from "../facts";
import { RFW_PROCESS } from "../journey";
import { BODY_FONT, LINE } from "../parts";
import { Interstage, PART, ROCKET_H, StageOne, StageTwo, Tower, Upper, type RocketPart } from "./RocketParts";
import type { LabelSpec } from "./SaturnScene";

/**
 * The 4 weeks as a Saturn V launch. A 3D model (./saturn-v.sculta, drawn by
 * ./SaturnScene) flies while the section is pinned:
 *   chapter 0  the team stacks the rocket
 *   chapter 1  stage 1 burns: test viability
 *   chapter 2  stage 2 burns: prepare for launch
 *   chapter 3  the third stage reaches orbit: Demo Day
 * Readers who ask for less motion, short screens, and anyone who taps "ดูเป็น
 * รายการ" get the same chapters as a plain list beside a still rocket.
 */

const SaturnScene = dynamic(() => import("./SaturnScene").then((m) => m.SaturnScene), { ssr: false });

/** Scroll points (0..1 through the section) where each chapter starts. */
const CHAPTER_AT = [0, 0.2, 0.56, 0.87];

function chapterOf(p: number): number {
  let index = 0;
  CHAPTER_AT.forEach((at, i) => {
    if (p >= at) index = i;
  });
  return index;
}

const LABELS: LabelSpec[] = [
  { group: "upper", text: "Demo Day", color: EL.flame, radius: 4.2, y: 87 },
  { group: "stage2", text: `02 · ${RFW_PROCESS[1].titleTh}`, color: EL.flameCore, radius: 5.9, y: 61 },
  { group: "stage1", text: `01 · ${RFW_PROCESS[0].titleTh}`, color: EL.toxicCyan, radius: 5.9, y: 24 },
];

function Checks({ index }: { index: 0 | 1 }) {
  const color = index === 0 ? EL.toxicCyan : EL.flameCore;
  return (
    <ul className="mt-4 space-y-1.5 sm:mt-5 sm:space-y-2.5">
      {RFW_PROCESS[index].checks.map((check) => (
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
      style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: "clamp(1.6rem, 4.4vw, 3.25rem)", lineHeight: 1.15 }}
    >
      {children}
    </h3>
  );
}

function SectionHeading() {
  return (
    <h2
      className="text-[#faf8f4]"
      style={{ fontFamily: EL_FONT.display, fontWeight: 200, fontSize: "clamp(1.9rem, 5vw, 3.75rem)", lineHeight: 1.12 }}
    >
      {RFW.weeks} สัปดาห์
      <span className="block italic" style={{ fontWeight: 300, color: EL.flameCore }}>
        จากผลงานในการแข่งขัน <span className="whitespace-nowrap">สู่ธุรกิจจริง</span>
      </span>
    </h2>
  );
}

/** The four chapters, in order. The first carries the section heading. */
function chapters(): ReactNode[] {
  const demo = RFW.demoDayOn ? formatThaiDate(RFW.demoDayOn) : null;
  return [
    <div key="assemble">
      <SectionHeading />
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

const pct = (part: RocketPart, k: "y" | "h") => `${(PART[part][k] / ROCKET_H) * 100}%`;

/** The stacked rocket as a drawing: the list view's picture, and no WebGL needed. */
function StillRocket() {
  const parts: [RocketPart, ReactNode][] = [
    ["stage1", <StageOne key="s1" />],
    ["interstage", <Interstage key="is" />],
    ["stage2", <StageTwo key="s2" />],
    ["upper", <Upper key="up" />],
    ["tower", <Tower key="tw" />],
  ];
  return (
    <div className="relative mx-auto aspect-[100/560] h-[56svh] max-h-[560px] shrink-0">
      {parts.map(([part, node]) => (
        <div key={part} className="absolute inset-x-0" style={{ top: pct(part, "y"), height: pct(part, "h") }}>
          {node}
        </div>
      ))}
    </div>
  );
}

/** All four chapters as a list beside the still rocket. */
function LaunchList({ onAnimate }: { onAnimate?: () => void }) {
  return (
    <section className={`border-t ${LINE} py-20 sm:py-28`} data-rfw-section="process">
      <div className="mx-auto grid max-w-6xl gap-14 px-5 sm:px-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-20">
        <ol className="space-y-14">
          {chapters().map((node, i) => (
            <li key={i}>{node}</li>
          ))}
        </ol>
        <div className="flex flex-col items-center gap-6">
          <StillRocket />
          {onAnimate && (
            <button
              type="button"
              onClick={onAnimate}
              className="text-sm text-[#e8e3d9] underline underline-offset-4"
              style={{ fontFamily: BODY_FONT }}
            >
              ดูแบบภาพเคลื่อนไหว
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/** Whether an element is on screen (with a margin), so the 3D canvas only draws when it could be seen. */
function useOnScreen(ref: React.RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setOn(entry.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return on;
}

function LaunchScene({ onList }: { onList: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const onScreen = useOnScreen(ref);
  const labelEls = useRef<(HTMLElement | null)[]>([]);
  const [chapter, setChapter] = useState(0);
  const chapterRef = useRef(0);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });
  useMotionValueEvent(p, "change", (v) => {
    const next = chapterOf(v);
    if (next !== chapterRef.current) {
      chapterRef.current = next;
      setChapter(next);
    }
  });

  const content = chapters();

  return (
    <section ref={ref} className="relative h-[520svh]" data-rfw-section="process" aria-label={`${RFW.weeks} สัปดาห์ของโครงการ`}>
      {/* Screen readers get every chapter in order, not just the visible one. */}
      <ol className="sr-only">
        {content.map((node, i) => (
          <li key={i}>{node}</li>
        ))}
      </ol>

      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* Shown until the 3D sky loads (and if WebGL is unavailable). */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, #06102e 0%, #0e2c86 40%, #2c66e4 74%, #86b3ff 100%)" }}
        />
        <SaturnScene progress={p} active={onScreen} labels={LABELS} labelEls={labelEls} />
        {/* While the team stacks the rocket, each stage says which part of the 4 weeks it is. The scene places them. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden sm:block">
          {LABELS.map((label, i) => (
            <span
              key={label.group}
              ref={(el) => {
                labelEls.current[i] = el;
              }}
              className="absolute left-0 top-0 flex items-center gap-1.5 whitespace-nowrap text-xs will-change-transform"
              style={{ opacity: 0, color: label.color, fontFamily: BODY_FONT }}
            >
              <span className="block h-px w-4" style={{ backgroundColor: label.color }} />
              {label.text}
            </span>
          ))}
        </div>

        <div className="relative mx-auto grid h-full max-w-6xl grid-rows-[auto_1fr] px-5 pt-[8svh] sm:px-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:grid-rows-1 lg:items-center lg:gap-16 lg:pt-0">
          <div className="grid" aria-hidden="true">
            {content.map((node, i) => (
              <div
                key={i}
                className="transition-[opacity,transform] duration-500 [grid-area:1/1]"
                style={{
                  opacity: chapter === i ? 1 : 0,
                  transform: `translateY(${chapter === i ? 0 : chapter > i ? -16 : 16}px)`,
                }}
              >
                {node}
              </div>
            ))}
          </div>
        </div>

        <div aria-hidden="true" className="absolute inset-x-5 bottom-4 h-px bg-[#f3efe6]/15 sm:inset-x-10">
          <motion.div className="h-px origin-left bg-[#ffd57a]" style={{ scaleX: p }} />
        </div>
        <button
          type="button"
          onClick={onList}
          className="absolute bottom-7 right-5 text-sm text-[#e8e3d9] underline underline-offset-4 sm:right-10"
          style={{ fontFamily: BODY_FONT }}
        >
          ดูเป็นรายการ
        </button>
      </div>
    </section>
  );
}

export function RfwLaunch() {
  const [list, setList] = useState(false);
  if (list) return <LaunchList onAnimate={() => setList(false)} />;
  return (
    <>
      {/* CSS decides on first paint: reduced motion and short screens get the list straight away. */}
      <div className="motion-reduce:hidden [@media(max-height:560px)]:hidden">
        <LaunchScene onList={() => setList(true)} />
      </div>
      <div className="hidden motion-reduce:block [@media(max-height:560px)]:block">
        <LaunchList />
      </div>
    </>
  );
}
