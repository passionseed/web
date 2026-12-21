"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { RFW } from "@/components/request-for-winners/facts";
import { Body, BodyDefs } from "@/components/shift/high/map/Bodies";
import m from "@/components/shift/high/map/map.module.css";
import { SkyDefs } from "@/components/shift/high/map/SkyScene";
import { ShipUse } from "@/components/shift/high/map/shipArt";

import d from "./deck.module.css";
import { deckLineSeed } from "./fonts";

/**
 * The round 1 orientation, one idea per slide, read from a screen share. It wears the map's look
 * (navy space, royal blue light, stars, grain, the map's gold) and the map's own art, set in LINE
 * Seed Sans TH. The map itself is not explained here: on the "open the map" slide everyone opens
 * /shift-high/map and Big walks through the real one, so the deck never drifts from it.
 * Each slide comes in one line at a time in reading order, then its picture moves (deck.module.css).
 * Thai lines that are not map copy are DRAFTS from Big's words (21 Dec 2026), for Big to edit.
 */

const ACCENT = "#ffd34d";
const MUTED = "rgba(255,255,255,0.62)";
const DANGER = "#ff6b5b";
/** Time between one line coming in and the next, in ms. */
const STEP = 450;

const LOOP = ["คุยกับคนจริง", "สร้างแค่ชิ้นเล็กๆ", "ให้เขาลองใช้", "ดูตัวเลข 1 ตัว", "ปรับ แล้ววนใหม่"];

/** What the team helps with. Mentor and framework lines are the SHIFT High page's own facts. */
const HELP: { title: string; body?: string }[] = [
  { title: "หาเพื่อนร่วมทีม", body: "ขาดคนเขียนโค้ด ออกแบบ หรือขาย บอกพี่ เราช่วยหาให้" },
  { title: "หาพาร์ทเนอร์", body: "คนหรือองค์กรที่จะลองของเราจริง เราช่วยหาและแนะนำให้" },
  ...(RFW.helpTh ?? []).slice(0, 2).map((h) => ({ title: h.title, body: h.body })),
  { title: "กิจกรรมและ resource อื่นๆ" },
];

const REDUCE = "(prefers-reduced-motion: reduce)";

function subscribeMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True when the reader asked for less motion (and on the server, so the first paint is still). */
function useStill(): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(REDUCE).matches,
    () => true,
  );
}

function Big({ children }: { children: ReactNode }) {
  return <h2 className="text-[clamp(2.2rem,5.4vw,5rem)] font-bold leading-[1.2]">{children}</h2>;
}

function Line({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <p className="mt-[2vh] text-[clamp(1.15rem,2.4vw,2.2rem)] leading-snug" style={muted ? { color: MUTED } : undefined}>
      {children}
    </p>
  );
}

function Hi({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={className} style={{ color: ACCENT }}>
      {children}
    </span>
  );
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="mt-[4vh] space-y-[2.2vh] text-[clamp(1.15rem,2.4vw,2.2rem)] leading-snug">
      {items.map((item, i) => (
        <li key={i} className="flex gap-[1.4vw]">
          <span className="font-bold tabular-nums" style={{ color: ACCENT }}>
            {i + 1}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
}

/** Text on the left, a picture on the right; stacked on narrow screens. The picture leans with the mouse. */
function Split({ text, art }: { text: ReactNode; art: ReactNode }) {
  return (
    <div className="grid items-center gap-[4vw] md:grid-cols-[1.1fr_1fr]">
      <div>{text}</div>
      <div data-in className="flex justify-center">
        <div className={`flex w-full justify-center ${d.near}`}>{art}</div>
      </div>
    </div>
  );
}

/** The map's rocket, hovering where it is parked. */
function Ship({ x, y, length, turn }: { x: number; y: number; length: number; turn: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <g className={d.float}>
        <ShipUse length={length} />
      </g>
    </g>
  );
}

/**
 * The rocket waits on its path, then flies along it and hovers where it stops. `from` and `to` are
 * shares of the path's length; `wait` and `fly` are seconds from the slide coming in. Still readers
 * get the rocket where it stops.
 */
function FlyingShip({ path, from, to, wait, fly, length, still }: { path: string; from: number; to: number; wait: number; fly: number; length: number; still: ReactNode }) {
  const quiet = useStill();
  if (quiet) return <>{still}</>;
  const total = wait + fly;
  return (
    <g>
      <animateMotion
        path={path}
        dur={`${total}s`}
        fill="freeze"
        rotate="auto"
        calcMode="spline"
        keyTimes={`0;${(wait / total).toFixed(3)};1`}
        keyPoints={`${from};${from};${to}`}
        keySplines="0 0 1 1;0.3 0.1 0.2 1"
      />
      <g className={d.float}>
        <ShipUse length={length} />
      </g>
    </g>
  );
}

const TITLE_PATH = "M40 260 C 140 230, 220 150, 330 60";

/** Comes in 4th on the title slide (title, 2 lines, picture), so the rocket leaves after that. */
function TitleArt({ wait = 2 }: { wait?: number }) {
  return (
    <svg viewBox="0 0 400 300" className="w-full max-w-[42vw]" aria-hidden="true">
      <path d={TITLE_PATH} fill="none" stroke="rgba(255,255,255,0.25)" strokeDasharray="2 8" strokeWidth={3} strokeLinecap="round" />
      <Body id="earth" x={70} y={240} r={52} />
      <Body id="jupiter" x={330} y={70} r={40} />
      <FlyingShip path={TITLE_PATH} from={0.12} to={0.56} wait={wait} fly={2.2} length={150} still={<Ship x={215} y={150} length={150} turn={-38} />} />
    </svg>
  );
}

function LoopArt() {
  const r = 38;
  return (
    <div className="relative aspect-square w-[min(40vw,58vh)]">
      <div className={`absolute inset-[12%] rounded-full border-2 border-dashed ${d.spin}`} style={{ borderColor: "rgba(255,211,77,0.45)" }} />
      {/* The dot that goes round the loop, the way the work does. */}
      <div className={`absolute inset-[12%] ${d.orbit}`}>
        <span className="absolute left-1/2 top-0 h-[1.6vh] w-[1.6vh] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: ACCENT }} />
      </div>
      <svg viewBox="-100 -100 200 200" className="absolute inset-[33%]" aria-hidden="true">
        <Body id="earth" x={0} y={0} r={80} />
      </svg>
      {LOOP.map((step, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / LOOP.length;
        return (
          <span
            key={step}
            className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-2xl border border-white/20 bg-[#01062b] px-[1vw] py-[0.8vh] text-[clamp(0.9rem,1.7vw,1.6rem)] font-bold"
            style={{ left: `${50 + r * Math.cos(angle)}%`, top: `${50 + r * Math.sin(angle)}%` }}
          >
            {step}
          </span>
        );
      })}
    </div>
  );
}

/** A team's ship parked at its planet, the way the map shows a team's place. */
function ParkedArt({ danger }: { danger?: boolean }) {
  return (
    <svg viewBox="0 0 340 260" className="w-full max-w-[36vw]" aria-hidden="true">
      <circle
        cx={150}
        cy={130}
        r={92}
        fill="none"
        stroke={danger ? DANGER : "rgba(255,255,255,0.28)"}
        strokeWidth={danger ? 4 : 2}
        strokeDasharray={danger ? "14 10" : "2 8"}
        strokeLinecap="round"
        className={danger ? d.march : undefined}
      />
      <Body id="mars" x={150} y={130} r={60} />
      {danger && (
        <text x={150} y={22} textAnchor="middle" fill={DANGER} fontSize={22} fontWeight={700}>
          โซนอันตราย
        </text>
      )}
      <Ship x={272} y={196} length={110} turn={-150} />
    </svg>
  );
}

const MOVE_PATH = "M95 200 C 170 200, 230 120, 320 95";

/**
 * Every ship waits at the first station; a mentor's check sends it on to the next one. The picture
 * comes in 5th (headline, 3 steps), the check pops, then the rocket flies to the next planet.
 */
function MoveArt() {
  return (
    <svg viewBox="0 0 400 300" className="w-full max-w-[40vw]" aria-hidden="true">
      <path d={MOVE_PATH} fill="none" stroke="rgba(255,255,255,0.3)" strokeDasharray="2 9" strokeWidth={3} strokeLinecap="round" />
      <Body id="earth" x={80} y={210} r={58} />
      <Body id="jupiter" x={330} y={90} r={44} />
      <g className={d.pop} style={{ animationDelay: "2.7s" }}>
        <circle cx={262} cy={205} r={24} fill={ACCENT} />
        <path d="M250 205 l8 9 l16 -18" fill="none" stroke="#01062b" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <FlyingShip path={MOVE_PATH} from={0.2} to={0.82} wait={3.4} fly={2} length={120} still={<Ship x={205} y={160} length={120} turn={-28} />} />
    </svg>
  );
}

function PhoneShot() {
  return (
    <div className="overflow-hidden rounded-[2.2vh] border-4 border-white/15 shadow-2xl">
      <Image src="/shift-high/orientation/map-phone.webp" alt="แผนที่ SHIFT High บนมือถือ" width={390} height={844} className="h-[72vh] w-auto" priority />
    </div>
  );
}

const SLIDES: { id: string; body: ReactNode }[] = [
  {
    id: "title",
    body: (
      <Split
        text={
          <>
            <Wordmark className="text-[clamp(1.4rem,3vw,2.6rem)]" />
            <h1 className="mt-[4vh] text-[clamp(3rem,7.4vw,7rem)] font-extrabold leading-[1.1]">SHIFT High รอบ 1</h1>
            <Line>ปฐมนิเทศ · จันทร์ 21 ธ.ค.</Line>
            <Line muted>
              เริ่มลุยจริง <Hi>จันทร์ 4 ม.ค.</Hi>
            </Line>
          </>
        }
        art={<TitleArt />}
      />
    ),
  },
  {
    id: "ice",
    body: (
      <h1 className="text-center text-[clamp(3.4rem,9vw,8.5rem)] font-bold">
        Ice <Hi>breaking</Hi>
      </h1>
    ),
  },
  {
    id: "why",
    body: (
      <Split
        text={
          <>
            <Line muted>เป้าของรอบนี้</Line>
            <Big>
              ส่งของจริง
              <br />
              ให้<Hi>คนจริง</Hi>ใช้
            </Big>
            <Line muted>แล้วยังทำต่อหลังจบรอบ</Line>
          </>
        }
        art={<TitleArt />}
      />
    ),
  },
  {
    id: "loop",
    body: (
      <Split
        text={
          <>
            <Line muted>startup จริงไม่ได้เดินเป็นเส้นตรง</Line>
            <Big>
              แต่<Hi>วนเป็นลูป</Hi>
            </Big>
            <Line>ทุกสัปดาห์ และพี่ๆ เห็นลูปของทุกทีม</Line>
          </>
        }
        art={<LoopArt />}
      />
    ),
  },
  {
    id: "onboard",
    body: (
      <Split
        text={
          <>
            <Line muted>ทำกันตอนนี้เลย</Line>
            <Big>เอายานขึ้นแผนที่</Big>
            <Steps
              items={[
                <>
                  ล็อกอินที่ <Hi>passionseed.org</Hi>
                </>,
                <>
                  เปิด <Hi className="whitespace-nowrap">passionseed.org/shift-high/map</Hi>
                </>,
                <>
                  หายานของเราที่<Hi>สถานีแรก</Hi>
                </>,
              ]}
            />
          </>
        }
        art={<PhoneShot />}
      />
    ),
  },
  {
    id: "move",
    body: (
      <Split
        text={
          <>
            <Big>
              ทุกทีมเริ่ม
              <br />
              ที่สถานีแรก
              <br />
              <Hi>พร้อมกัน</Hi>
            </Big>
            <Steps
              items={[
                "ตอบคำถามของสถานีบนไวท์บอร์ดของทีม",
                "พี่ๆ ตรวจคำตอบ",
                <>
                  <Hi>ผ่าน</Hi> ยานไปสถานีต่อไป
                </>,
              ]}
            />
          </>
        }
        art={<MoveArt />}
      />
    ),
  },
  {
    id: "stuck",
    body: (
      <Split
        text={
          <>
            <Big>
              ติด = <Hi>ปกติ</Hi>
            </Big>
            <Line>ไอเดียไม่เวิร์ก เปลี่ยนได้ นั่นคือการ pivot</Line>
            <Line>
              จอดยานที่<span style={{ color: DANGER }}>โซนอันตราย</span> พี่จะเห็นแล้วเข้าไปช่วย
            </Line>
            <Line muted>เปิดบนแผนที่ 4 ม.ค. ก่อนหน้านั้นบอกพี่ในห้องทีมได้เลย</Line>
          </>
        }
        art={<ParkedArt danger />}
      />
    ),
  },
  {
    id: "help",
    body: (
      <>
        <Big>
          เราช่วย<Hi>อะไร</Hi>ได้บ้าง
        </Big>
        <div className="mt-[4vh] grid grid-cols-2 gap-[1.6vw] md:grid-cols-3">
          {HELP.map((item) => (
            <div key={item.title} data-in className="rounded-2xl border border-white/15 bg-white/[0.03] p-[1.6vw]">
              <p className="text-[clamp(1.05rem,2vw,1.9rem)] font-bold leading-snug" style={{ color: ACCENT }}>
                {item.title}
              </p>
              {item.body && <p className="mt-[1vh] text-[clamp(0.85rem,1.35vw,1.25rem)] leading-snug">{item.body}</p>}
            </div>
          ))}
        </div>
      </>
    ),
  },
  {
    id: "calendar",
    body: (
      <>
        <Line muted>จันทร์ พุธ เสาร์ 19:00 ใน Discord</Line>
        <Steps
          items={[
            <>
              <Hi>จ. 4 ม.ค.</Hi> เริ่มลุยจริง
            </>,
            "30 ม.ค. ถึง 1 ก.พ. พักสอบ TGAT/TPAT",
            <>
              <Hi>ส. 6 ก.พ.</Hi> Demo Day: ของใช้ได้จริง และมีหลักฐานจากคนจริง
            </>,
          ]}
        />
      </>
    ),
  },
  {
    id: "homework",
    body: (
      <>
        <Line muted>ก่อนเจอกัน 4 ม.ค.</Line>
        <Big>
          คุยกับคนจริง <Hi>3 คน</Hi>
        </Big>
        <Line>จดคำพูดของเขามาตรงๆ ไม่ต้องสรุปให้สวย</Line>
      </>
    ),
  },
  {
    id: "qa",
    body: (
      <Split
        text={
          <>
            <Big>ถามได้เลย</Big>
            <Wordmark className="mt-[6vh] block text-[clamp(1.2rem,2.4vw,2rem)]" />
          </>
        }
        art={<TitleArt wait={1} />}
      />
    ),
  },
];

const NEXT_KEYS = ["ArrowRight", "ArrowDown", " ", "PageDown"];
const PREV_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];

function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
}

export function OrientationDeck() {
  const [index, setIndex] = useState(0);
  const page = useRef<HTMLElement>(null);
  const slide = useRef<HTMLElement>(null);
  const last = SLIDES.length - 1;
  const go = useCallback((step: number) => setIndex((i) => Math.min(last, Math.max(0, i + step))), [last]);

  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if (NEXT_KEYS.includes(event.key)) {
        event.preventDefault();
        go(1);
      } else if (PREV_KEYS.includes(event.key)) {
        event.preventDefault();
        go(-1);
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        toggleFullscreen();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // Each slide comes in one line at a time, in reading order: headings, lines, steps, tiles, picture.
  useEffect(() => {
    const root = slide.current;
    if (!root || window.matchMedia(REDUCE).matches) return;
    const all = Array.from(root.querySelectorAll<HTMLElement>("h1, h2, p, li, [data-in]"));
    const outer = all.filter((el) => !all.some((other) => other !== el && other.contains(el)));
    const runs = outer.map((el, i) =>
      el.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], {
        duration: 550,
        delay: i * STEP,
        easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
        fill: "backwards",
      }),
    );
    return () => runs.forEach((run) => run.cancel());
  }, [index]);

  // Mouse parallax: stars lean away from the mouse, pictures lean toward it.
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    function onMove(event: PointerEvent): void {
      el?.style.setProperty("--px", ((event.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      el?.style.setProperty("--py", ((event.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    }
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <main
      ref={page}
      className={`${deckLineSeed.variable} relative isolate flex min-h-[100dvh] cursor-pointer select-none flex-col justify-center overflow-clip bg-[#01062b] px-[7vw] py-[8vh] text-white`}
      style={{ fontFamily: "var(--font-deck-line-seed), var(--font-noto-sans-thai), sans-serif" }}
      onClick={(event) => go(event.clientX < window.innerWidth / 3 ? -1 : 1)}
    >
      <div className={`${m.stars} ${d.far}`} aria-hidden="true" />
      <div className={m.light} aria-hidden="true" />
      <div className={m.grain} aria-hidden="true" />
      {/* The map's shared art: the rocket symbol and the planets' clips, drawn once for every slide. */}
      <SkyDefs />
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <BodyDefs />
      </svg>
      <section ref={slide} key={SLIDES[index].id} aria-live="polite">
        {SLIDES[index].body}
      </section>
      <div className="absolute bottom-[3vh] left-[7vw] right-[7vw] flex gap-1.5" aria-hidden>
        {SLIDES.map((slide, i) => (
          <span key={slide.id} className="h-1 flex-1 rounded-full" style={{ background: i <= index ? ACCENT : "rgba(255,255,255,0.15)" }} />
        ))}
      </div>
    </main>
  );
}
