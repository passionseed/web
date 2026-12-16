"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { motion, motionValue, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { RFW, thaiDateWithYear } from "../facts";
import { RFW_PROCESS } from "../journey";
import { BODY_FONT, LINE } from "../parts";
import { RfwLoading } from "../RfwLoading";
import { Interstage, PART, ROCKET_H, StageOne, StageTwo, Tower, Upper, type RocketPart } from "./RocketParts";
import { CheckScreen } from "./CheckScreen";
import { activeCheck, checkState, type CheckState } from "./checks";
import { LaunchHud } from "./LaunchHud";
import { DemoDayBack, DemoDayFront } from "./DemoDayStage";
import { MissionControlBack, MissionControlFront } from "./MissionControl";
import { MISSION_SCREEN, missionAt, screenClip, screenTransform, STAGE_SCREEN, stageAt, WIDE_QUERY } from "./sceneRects";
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

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The two rooms (0..1 each): shot 5 pulls back from the flight into mission
 * control, where the "prepare for launch" checks run on the consoles, then
 * pushes back into the wall screen; shot 6 ends on the Demo Day stage, the
 * PassionSeed sticker on its big screen.
 */
/**
 * Scroll (0..1 through the section) to story progress p. Each beat gets its
 * own share of the scroll, so nothing rushes: the opening descent from orbit
 * (p stays 0), the stack, lift-off, the five viability checks, staging,
 * mission control, orbit and the sticker, Demo Day, then a short hold so the
 * apply button settles before the section lets go.
 */
const DESCENT_END = 0.06;
const SCROLL_AT = [0, DESCENT_END, 0.17, 0.23, 0.5, 0.58, 0.8, 0.88, 0.985, 1];
const STORY_AT = [0, 0, 0.178, 0.235, 0.56, 0.66, 0.875, 0.94, 1, 1];


/** True on screens at least 1024px wide (the rooms' wide layout). */
function useWide() {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia(WIDE_QUERY);
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return wide;
}

/** Scroll points (0..1 through the section) where each chapter starts. */
const CHAPTER_AT = [0, 0.178, 0.235, 0.56, 0.87];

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

function CheckMark({ state, color }: { state: CheckState; color: string }) {
  if (state === "passed") {
    return (
      <span aria-hidden="true" className="grid h-3 w-3 place-items-center text-[9px] leading-none text-[#03040b]" style={{ backgroundColor: color }}>
        ✓
      </span>
    );
  }
  if (state === "failed") {
    return (
      <span aria-hidden="true" className="grid h-3 w-3 place-items-center text-[10px] font-bold leading-none text-[#ff6b5a]">
        ✕
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`block h-3 w-3 border ${state === "checking" ? "animate-pulse" : ""}`}
      style={{ borderColor: color, backgroundColor: state === "checking" ? `${color}66` : "transparent" }}
    />
  );
}

/** One check: static in the list view, or live (pending, checking, failed, passed) with the scroll. */
function CheckRow({ index, i, progress }: { index: 0 | 1; i: number; progress?: MotionValue<number> }) {
  const color = index === 0 ? EL.toxicCyan : EL.flameCore;
  const check = RFW_PROCESS[index].checks[i];
  const [state, setState] = useState<CheckState>(() => (progress ? checkState(progress.get(), index, i) : "pending"));
  useMotionValueEvent(progress ?? STILL, "change", (v) => {
    const next = checkState(v, index, i);
    if (next !== state) setState(next);
  });
  return (
    <li
      className={`grid grid-cols-[0.75rem_1fr] items-center gap-3 transition-opacity duration-300 ${state === "failed" ? "rfw-shake" : ""}`}
      style={{ opacity: progress && state === "pending" ? 0.45 : 1 }}
    >
      <CheckMark state={progress ? state : "pending"} color={color} />
      <span className="text-sm text-[#faf8f4] sm:text-base" style={{ fontFamily: BODY_FONT }}>
        {check.th}
        <span className="ml-2 text-[11px] text-[#e8e3d9]/60 sm:text-xs" style={{ fontFamily: EL_FONT.mono }}>
          {check.en}
        </span>
      </span>
    </li>
  );
}

const STILL = motionValue(0);

/** Phones: under the check screen, only the running check in Thai, so the list never runs into the rocket. */
function ActiveCheckLine({ progress }: { progress: MotionValue<number> }) {
  const checks = RFW_PROCESS[0].checks;
  const read = (v: number) => {
    const i = activeCheck(v, 0, checks.length);
    return { i, state: checkState(v, 0, i) };
  };
  const [now, setNow] = useState(() => read(progress.get()));
  useMotionValueEvent(progress, "change", (v) => {
    const next = read(v);
    if (next.i !== now.i || next.state !== now.state) setNow(next);
  });
  return (
    <p
      className={`mt-3 grid grid-cols-[0.75rem_1fr] items-center gap-3 text-sm text-[#faf8f4] sm:hidden ${now.state === "failed" ? "rfw-shake" : ""}`}
      style={{ fontFamily: BODY_FONT }}
    >
      <CheckMark state={now.state} color={EL.toxicCyan} />
      {checks[now.i].th}
    </p>
  );
}

function Checks({ index, progress }: { index: 0 | 1; progress?: MotionValue<number> }) {
  return (
    <ul className="mt-4 space-y-1.5 sm:mt-5 sm:space-y-2.5">
      {RFW_PROCESS[index].checks.map((check, i) => (
        <CheckRow key={check.en} index={index} i={i} progress={progress} />
      ))}
    </ul>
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

/**
 * The chapters, in order: the stack, lift-off (when it starts), test
 * viability, prepare for launch, Demo Day. Pass the scroll progress to make
 * the checks run live.
 */
function chapters(progress?: MotionValue<number>): ReactNode[] {
  const demo = RFW.demoDayOn ? formatThaiDate(RFW.demoDayOn) : null;
  return [
    <div key="assemble">
      <SectionHeading />
      <p className="mt-5 max-w-md text-base text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
        ผลงานที่ชนะมาแล้วคือจุดเริ่มต้น ทีมประกอบมันขึ้นเป็นจรวดทีละท่อน
      </p>
    </div>,
    <div key="liftoff">
      {RFW.startsOn && <ChapterTitle>เริ่ม {thaiDateWithYear(RFW.startsOn)}</ChapterTitle>}
      <p className="mt-4 text-base text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
        {[RFW.sessionTime && `${RFW.sessionTime} น.`, RFW.formatTh].filter(Boolean).join(" · ")}
      </p>
    </div>,
    <div key="viability">
      <ChapterTitle>{RFW_PROCESS[0].titleTh}</ChapterTitle>
      {/* Live, each check runs as a graphic on a screen while the rocket climbs. */}
      {progress && <CheckScreen progress={progress} className="mt-5" />}
      {progress && <ActiveCheckLine progress={progress} />}
      <div className={progress ? "hidden sm:block" : undefined}>
        <Checks index={0} progress={progress} />
      </div>
    </div>,
    <div key="launch">
      <ChapterTitle>{RFW_PROCESS[1].titleTh}</ChapterTitle>
      <Checks index={1} progress={progress} />
    </div>,
    <div key="demo">
      <ChapterTitle>ขึ้นเวที Demo Day</ChapterTitle>
      {demo && (
        <p className="mt-4 text-base text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
          {RFW.demoDayTh ?? "นำเสนอผลงาน"} {demo}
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

/** If the 3D scene throws (no WebGL, a failed model), the section keeps its painted sky and all of its story. */
class SceneBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("RFW launch scene failed; showing the painted sky instead.", error);
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Latches true on the first bit of scroll toward the element. It starts 1.6 screens down (the hero is 1.85
 * tall, this section overlaps its end by 0.25), so the margin must stay under 60% or it loads at once. The 3D
 * code, the models and the rooms' sprites load then, while the hero's own launch plays. Someone who
 * only reads the first screen, or pays from it, never downloads them.
 */
function useNear(ref: React.RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "48% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, near]);
  return near;
}

/** Readers who get the list instead (less motion, short screens) never download the 3D scene. */
const LITE_QUERY = "(prefers-reduced-motion: reduce), (max-height: 560px)";
function useLite() {
  const [lite, setLite] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia(LITE_QUERY);
    const update = () => setLite(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return lite;
}

function LaunchScene({ onList }: { onList: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const onScreen = useOnScreen(ref);
  const near = useNear(ref);
  const lite = useLite();
  // iOS can drop the WebGL context under memory pressure. Show the painted sky, then rebuild the scene
  // (twice at most); after that, stay on the painted sky rather than a frozen frame.
  const [lost, setLost] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // True once the rocket is drawn, or never will be: the spinner goes either way.
  const [settled, setSettled] = useState(false);
  const settle = () => setSettled(true);
  const retry = useRef<number | null>(null);
  useEffect(() => () => {
    if (retry.current !== null) window.clearTimeout(retry.current);
  }, []);
  const onLost = () => {
    setLost(true);
    if (attempt >= 2 || retry.current !== null) return;
    retry.current = window.setTimeout(() => {
      retry.current = null;
      setAttempt((a) => a + 1);
      setSettled(false);
      setLost(false);
    }, 1200);
  };
  const labelEls = useRef<(HTMLElement | null)[]>([]);
  const [chapter, setChapter] = useState(0);
  const chapterRef = useRef(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // A light spring on the raw scroll: wheel steps and touch flicks glide instead of jumping frames.
  const scroll = useSpring(scrollYProgress, { stiffness: 170, damping: 34, mass: 0.5, restDelta: 0.00005 });
  const p = useTransform(scroll, SCROLL_AT, STORY_AT);
  // The rooms follow the raw scroll, not the spring: the apply button is in place the moment the reader is.
  const pRaw = useTransform(scrollYProgress, SCROLL_AT, STORY_AT);
  // 1 while the camera falls from orbit to the pad, at the very start.
  const descent = useTransform(scroll, [0, DESCENT_END], [1, 0]);
  useMotionValueEvent(p, "change", (v) => {
    const next = chapterOf(v);
    if (next !== chapterRef.current) {
      chapterRef.current = next;
      setChapter(next);
    }
  });

  const content = chapters(p);
  const wide = useWide();
  // Off screen the rooms are switched off, so their crowds and clocks stop ticking. Set from events
  // (never computed during a render), so the rooms never update while this component renders.
  const mission = useMotionValue(0);
  const stage = useMotionValue(0);
  const onScreenRef = useRef(onScreen);
  const syncRooms = () => {
    const v = pRaw.get();
    mission.set(onScreenRef.current ? missionAt(v) : 0);
    stage.set(onScreenRef.current ? stageAt(v) : 0);
  };
  useMotionValueEvent(pRaw, "change", syncRooms);
  useEffect(() => {
    onScreenRef.current = onScreen;
    syncRooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- syncRooms reads only refs and motion values
  }, [onScreen]);
  // The flight shrinks into each room's screen; the rooms want it in place by 0.6 of their reveal.
  const canvasTransform = useTransform(p, (v) => {
    const s = stageAt(v);
    if (s > 0) return screenTransform(wide ? STAGE_SCREEN.wide : STAGE_SCREEN.narrow, clamp01(s / 0.6));
    return screenTransform(wide ? MISSION_SCREEN.wide : MISSION_SCREEN.narrow, clamp01(missionAt(v) / 0.6));
  });
  // On phones the screens are 16:9: the canvas is cut to a band across its middle as it shrinks.
  const canvasClip = useTransform(p, (v) => {
    const s = stageAt(v);
    if (s > 0) return screenClip(wide ? STAGE_SCREEN.wide : STAGE_SCREEN.narrow, clamp01(s / 0.6));
    return screenClip(wide ? MISSION_SCREEN.wide : MISSION_SCREEN.narrow, clamp01(missionAt(v) / 0.6));
  });
  // The chapter copy steps aside while a room is on screen; the room carries the story there.
  const copy = useTransform(p, (v) => 1 - clamp01(Math.max(missionAt(v), stageAt(v)) * 3));

  return (
    <section ref={ref} className="relative -mt-[25svh] h-[1000svh]" data-rfw-section="process" aria-label={`${RFW.weeks} สัปดาห์ของโครงการ`}>
      <style>{`@keyframes rfw-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}.rfw-shake{animation:rfw-shake .22s linear infinite}@media (prefers-reduced-motion: reduce){.rfw-shake{animation:none}}`}</style>
      {/* Screen readers get every chapter in order, not just the visible one. */}
      <ol className="sr-only">
        {chapters().map((node, i) => (
          <li key={i}>{node}</li>
        ))}
      </ol>

      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {near && <MissionControlBack reveal={mission} progress={p} />}
        {near && <DemoDayBack reveal={stage} />}
        {/* The flight. In the rooms it shrinks onto their screens. */}
        <motion.div aria-hidden="true" className="absolute inset-0 overflow-hidden" style={{ transform: canvasTransform, clipPath: canvasClip }}>
          {/* Shown until the 3D sky loads (and if WebGL is unavailable). */}
          <div
            className="absolute inset-0"
            style={{ background: "linear-gradient(180deg, #06102e 0%, #0e2c86 40%, #2c66e4 74%, #86b3ff 100%)" }}
          />
          {near && !lite && !lost && !settled && <RfwLoading className="left-1/2 top-[62%] lg:left-[68%] lg:top-1/2" />}
          {near && !lite && !lost && (
            <SceneBoundary key={attempt} onFail={settle}>
              <SaturnScene progress={p} descent={descent} active={onScreen} wide={wide} labels={LABELS} labelEls={labelEls} onLost={onLost} onDrawn={settle} />
            </SceneBoundary>
          )}
        </motion.div>
        {near && <MissionControlFront reveal={mission} progress={p} />}
        {near && <DemoDayFront reveal={stage} />}
        {/* A scrim on the text side, so the copy reads over any shot. */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: copy }}
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(3,4,11,0.86)_0%,rgba(3,4,11,0.6)_40%,rgba(3,4,11,0)_64%)] lg:bg-[linear-gradient(90deg,rgba(3,4,11,0.72)_0%,rgba(3,4,11,0.42)_34%,rgba(3,4,11,0)_56%)]"
        />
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

        {/* The hero ends on this same blue (RfwHero): the top of the frame starts there too, so the join never shows. */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: descent }}
          className="pointer-events-none absolute inset-x-0 top-0 h-[46%] bg-[linear-gradient(180deg,#06204c_0%,rgba(6,32,76,0.82)_38%,rgba(6,32,76,0)_100%)]"
        />

        <div className="pointer-events-none relative mx-auto grid h-full max-w-6xl grid-rows-[auto_1fr] px-5 pt-[max(8svh,4.75rem)] sm:px-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:grid-rows-1 lg:items-center lg:gap-16 lg:pt-0">
          <motion.div className="grid" aria-hidden="true" style={{ opacity: copy }}>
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
          </motion.div>
        </div>

        {/* A low band of shade so the telemetry stays readable over exhaust and cloud. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-[linear-gradient(0deg,rgba(3,4,11,0.86)_0%,rgba(3,4,11,0.6)_45%,rgba(3,4,11,0))] sm:h-40" />
        <LaunchHud progress={p} />
        <div aria-hidden="true" className="absolute inset-x-5 bottom-4 h-px bg-[#f3efe6]/15 sm:inset-x-10">
          <motion.div className="h-px origin-left bg-[#ffd57a]" style={{ scaleX: scroll }} />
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
