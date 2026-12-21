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
import { deckThai } from "./fonts";

/**
 * The round 1 orientation, one idea per slide, read from a screen share. It wears the map's look
 * (navy space, royal blue light, stars, grain, the map's gold) and the map's own art, set in IBM
 * Plex Sans Thai. The map itself is not explained here: on the "open the map" slide everyone opens
 * /shift-high/map and Big walks through the real one, so the deck never drifts from it.
 * Motion is fast: a slide's text is there at once, the stars rush past, the picture snaps in and
 * moves (deck.module.css).
 * Thai lines that are not map copy are DRAFTS from Big's words (21 Dec 2026), for Big to edit.
 */

const ACCENT = "#ffd34d";
const MUTED = "rgba(255,255,255,0.62)";
const DANGER = "#ff6b5b";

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
  return <h2 className="text-[clamp(2.2rem,5.4vw,5rem)] font-semibold leading-[1.2]">{children}</h2>;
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
          <span className="font-semibold tabular-nums" style={{ color: ACCENT }}>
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

function TitleArt() {
  return (
    <svg viewBox="0 0 400 300" className="w-full max-w-[42vw]" aria-hidden="true">
      <path d={TITLE_PATH} fill="none" stroke="rgba(255,255,255,0.25)" strokeDasharray="2 8" strokeWidth={3} strokeLinecap="round" />
      <Body id="earth" x={70} y={240} r={52} />
      <Body id="jupiter" x={330} y={70} r={40} />
      <FlyingShip path={TITLE_PATH} from={0.12} to={0.56} wait={0.35} fly={1} length={150} still={<Ship x={215} y={150} length={150} turn={-38} />} />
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
            className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-2xl border border-white/20 bg-[#01062b] px-[1vw] py-[0.8vh] text-[clamp(0.9rem,1.7vw,1.6rem)] font-semibold"
            style={{ left: `${50 + r * Math.cos(angle)}%`, top: `${50 + r * Math.sin(angle)}%` }}
          >
            {step}
          </span>
        );
      })}
    </div>
  );
}

/**
 * The danger zone is a black hole: a team that is stuck parks its ship there, and the mentors see
 * it. The disc turns, and the rocket circles it, being pulled in.
 */
/** Turns its children round (0, 0), once per `dur` seconds; still for readers who ask for less motion. */
function Turn({ dur, children }: { dur: number; children: ReactNode }) {
  const still = useStill();
  return (
    <g>
      {!still && <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur={`${dur}s`} repeatCount="indefinite" />}
      {children}
    </g>
  );
}

function BlackHoleArt() {
  const arms = [0, 72, 144, 216, 288];
  return (
    <svg viewBox="-170 -150 340 300" className="w-full max-w-[36vw]" aria-hidden="true">
      <defs>
        <radialGradient id="deck-hole-disc">
          <stop offset="0.34" stopColor="#ff8a1f" stopOpacity="0" />
          <stop offset="0.42" stopColor="#ffd34d" stopOpacity="0.95" />
          <stop offset="0.58" stopColor="#ff6b5b" stopOpacity="0.55" />
          <stop offset="1" stopColor="#6b1fd1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle r={140} fill="url(#deck-hole-disc)" />
      <Turn dur={6}>
        {arms.map((turn) => (
          <path key={turn} d="M0 -52 C 46 -60, 92 -30, 118 18" transform={`rotate(${turn})`} fill="none" stroke="#ffd34d" strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" />
        ))}
      </Turn>
      <Turn dur={3}>
        {arms.map((turn) => (
          <path key={turn} d="M0 -50 C 30 -56, 60 -40, 76 -8" transform={`rotate(${turn + 36})`} fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={2.5} strokeLinecap="round" />
        ))}
      </Turn>
      <circle r={50} fill="#000" />
      <circle r={52} fill="none" stroke="#ffd34d" strokeWidth={2.5} />
      <text y={-124} textAnchor="middle" fill={DANGER} fontSize={22} fontWeight={600}>
        หลุมดำ
      </text>
      <Turn dur={9}>
        <g transform="translate(0 -96)">
          <g className={d.float}>
            <ShipUse length={70} />
          </g>
        </g>
      </Turn>
    </svg>
  );
}

/**
 * The team's whiteboard: notes on a board, and the lasso that draws itself round one of them to
 * send it in as the station's answer.
 */
function WhiteboardArt() {
  const notes = [
    { x: 40, y: 50, fill: "#ffd34d", turn: -4 },
    { x: 170, y: 40, fill: "#ff9eb5", turn: 3 },
    { x: 100, y: 150, fill: "#8fd3ff", turn: -2 },
  ];
  return (
    <svg viewBox="0 0 380 290" className="w-full max-w-[38vw]" aria-hidden="true">
      <rect x={4} y={4} width={372} height={282} rx={18} fill="#f6f4ee" />
      {notes.map((n, i) => (
        <g key={i} transform={`translate(${n.x} ${n.y}) rotate(${n.turn})`}>
          <rect width={96} height={84} rx={6} fill={n.fill} />
          <path d="M14 26 H 80 M14 44 H 70 M14 62 H 58" stroke="#01062b" strokeOpacity={0.45} strokeWidth={5} strokeLinecap="round" />
        </g>
      ))}
      <path
        className={d.draw}
        pathLength={1}
        style={{ animationDelay: "0.25s" }}
        d="M88 142 C 70 180, 92 252, 160 250 C 226 248, 236 176, 208 146 C 180 120, 116 120, 94 140"
        fill="none"
        stroke="#0a34f2"
        strokeWidth={4}
        strokeDasharray="1"
        strokeLinecap="round"
      />
      <g className={d.pop} style={{ animationDelay: "0.95s" }}>
        <rect x={232} y={206} width={112} height={48} rx={24} fill="#0a34f2" />
        <text x={288} y={238} textAnchor="middle" fill="#fff" fontSize={22} fontWeight={600}>
          ส่งคำตอบ
        </text>
      </g>
    </svg>
  );
}

const MOVE_PATH = "M95 200 C 170 200, 230 120, 320 95";

/**
 * Every ship waits at the first station; a mentor's check pops, then the rocket flies to the next
 * planet.
 */
function MoveArt() {
  return (
    <svg viewBox="0 0 400 300" className="w-full max-w-[40vw]" aria-hidden="true">
      <path d={MOVE_PATH} fill="none" stroke="rgba(255,255,255,0.3)" strokeDasharray="2 9" strokeWidth={3} strokeLinecap="round" />
      <Body id="earth" x={80} y={210} r={58} />
      <Body id="jupiter" x={330} y={90} r={44} />
      <g className={d.pop} style={{ animationDelay: "0.35s" }}>
        <circle cx={262} cy={205} r={24} fill={ACCENT} />
        <path d="M250 205 l8 9 l16 -18" fill="none" stroke="#01062b" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <FlyingShip path={MOVE_PATH} from={0.2} to={0.82} wait={0.8} fly={1} length={120} still={<Ship x={205} y={160} length={120} turn={-28} />} />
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
            <h1 className="mt-[4vh] text-[clamp(3rem,7.4vw,7rem)] font-semibold leading-[1.1]">SHIFT High รอบ 1</h1>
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
      <h1 className="text-center text-[clamp(3.4rem,9vw,8.5rem)] font-semibold">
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
    id: "whiteboard",
    body: (
      <Split
        text={
          <>
            <Line muted>ทำกันตอนนี้เลย</Line>
            <Big>ไวท์บอร์ดของทีม</Big>
            <Steps
              items={[
                <>
                  เปิด <Hi className="whitespace-nowrap">passionseed.org/whiteboard</Hi>
                </>,
                <>
                  คนหนึ่งกด <Hi>บอร์ดใหม่</Hi> ตั้งชื่อทีม
                </>,
                <>
                  กด <Hi>แชร์</Hi> คัดลอกลิงก์ ส่งในห้องทีมใน Discord
                </>,
                "ทุกคนเปิดลิงก์ แล้วลองวาดด้วยกัน",
              ]}
            />
            <Line muted>วาดวงล้อมคำตอบเพื่อส่ง เปิดใช้ 4 ม.ค.</Line>
          </>
        }
        art={<WhiteboardArt />}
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
              จอดยานที่<span style={{ color: DANGER }}>หลุมดำ</span> พี่จะเห็นแล้วเข้าไปช่วย
            </Line>
            <Line muted>เปิดบนแผนที่ 4 ม.ค. ก่อนหน้านั้นบอกพี่ในห้องทีมได้เลย</Line>
          </>
        }
        art={<BlackHoleArt />}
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
              <p className="text-[clamp(1.05rem,2vw,1.9rem)] font-semibold leading-snug" style={{ color: ACCENT }}>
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
        art={<TitleArt />}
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
  const stars = useRef<HTMLDivElement>(null);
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

  // Fast slide change: the stars rush past the way we are going, the slide slides in, the picture snaps in.
  const from = useRef(0);
  useEffect(() => {
    const dir = index >= from.current ? 1 : -1;
    from.current = index;
    if (window.matchMedia(REDUCE).matches) return;
    const runs: Animation[] = [];
    if (stars.current) {
      runs.push(
        stars.current.animate([{ transform: `translate3d(${dir * 140}px, 0, 0)` }, { transform: "translate3d(0, 0, 0)" }], {
          duration: 420,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
          composite: "add",
        }),
      );
    }
    const root = slide.current;
    if (root) {
      runs.push(root.animate([{ opacity: 0, transform: `translateX(${dir * 36}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" }));
      root.querySelectorAll<HTMLElement>("[data-in]").forEach((el) =>
        runs.push(
          el.animate([{ opacity: 0, transform: "scale(0.86)" }, { opacity: 1, transform: "none" }], {
            duration: 380,
            delay: 60,
            easing: "cubic-bezier(0.3, 1.4, 0.5, 1)",
            fill: "backwards",
          }),
        ),
      );
    }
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
      className={`${deckThai.variable} relative isolate flex min-h-[100dvh] cursor-pointer select-none flex-col justify-center overflow-clip bg-[#01062b] px-[7vw] py-[8vh] text-white`}
      style={{ fontFamily: "var(--font-deck-thai), var(--font-noto-sans-thai), sans-serif" }}
      onClick={(event) => go(event.clientX < window.innerWidth / 3 ? -1 : 1)}
    >
      <div ref={stars} className={`${m.stars} ${d.far}`} aria-hidden="true" />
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
