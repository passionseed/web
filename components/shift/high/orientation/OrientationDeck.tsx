"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { BELTS, MAP_INTRO, PACE, SHIP_RULE, STATIONS } from "@/lib/content/shift-high";

/**
 * The round 1 orientation, one idea per slide, read from a screen share. The map slides read the
 * map's own copy, so they never drift from /shift-high/map.
 * Thai lines that are not map copy are DRAFTS from Big's words (21 Dec 2026), for Big to edit.
 */

const ACCENT = "#f5c542";
const MUTED = "rgba(255,255,255,0.6)";

function Big({ children }: { children: ReactNode }) {
  return <h2 className="text-[clamp(2.2rem,5.6vw,5.2rem)] font-bold leading-[1.2]">{children}</h2>;
}

function Line({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <p className="mt-[2vh] text-[clamp(1.2rem,2.6vw,2.4rem)] leading-snug" style={muted ? { color: MUTED } : undefined}>
      {children}
    </p>
  );
}

function Hi({ children }: { children: ReactNode }) {
  return <span style={{ color: ACCENT }}>{children}</span>;
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="mt-[4vh] space-y-[2.2vh] text-[clamp(1.2rem,2.6vw,2.4rem)] leading-snug">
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

const ZONES = [1, 2, 3, 4] as const;

const LOOP = ["คุยกับคนจริง", "สร้างแค่ชิ้นเล็กๆ", "ให้เขาลองใช้", "ดูตัวเลข 1 ตัว", "ปรับ แล้ววนใหม่"];

const SLIDES: { id: string; body: ReactNode }[] = [
  {
    id: "title",
    body: (
      <>
        <Wordmark className="text-[clamp(1.4rem,3vw,2.6rem)]" />
        <h1 className="mt-[4vh] text-[clamp(3rem,8vw,7.5rem)] font-bold leading-[1.1]">SHIFT High รอบ 1</h1>
        <Line>ปฐมนิเทศ · จันทร์ 21 ธ.ค.</Line>
        <Line muted>
          เริ่มลุยจริง <Hi>จันทร์ 4 ม.ค.</Hi>
        </Line>
      </>
    ),
  },
  {
    id: "ice",
    body: (
      <>
        <Line muted>ทีมละ 1 นาที</Line>
        <Big>แนะนำทีมกันหน่อย</Big>
        <Steps
          items={[
            "โปรเจกต์เราคืออะไร ใน 1 ประโยค",
            <>
              เรื่องที่เรา<Hi>ยังไม่รู้ที่สุด</Hi>เกี่ยวกับคนใช้
            </>,
          ]}
        />
      </>
    ),
  },
  {
    id: "why",
    body: (
      <>
        <Line muted>เป้าของรอบนี้</Line>
        <Big>
          ส่งของจริง
          <br />
          ให้<Hi>คนจริง</Hi>ใช้
        </Big>
        <Line muted>แล้วยังทำต่อหลังจบรอบ</Line>
      </>
    ),
  },
  {
    id: "loop",
    body: (
      <>
        <Line muted>startup จริงไม่ได้เดินเป็นเส้นตรง แต่วนเป็นลูป</Line>
        <div className="mt-[5vh] flex flex-wrap items-center gap-x-[1.2vw] gap-y-[2vh] text-[clamp(1.1rem,2.4vw,2.2rem)] font-semibold">
          {LOOP.map((step, i) => (
            <span key={step} className="flex items-center gap-[1.2vw]">
              <span className="rounded-2xl border border-white/20 px-[1.4vw] py-[1.2vh]">{step}</span>
              {i < LOOP.length - 1 && <span style={{ color: ACCENT }}>→</span>}
            </span>
          ))}
          <span style={{ color: ACCENT }}>↺</span>
        </div>
        <Line>
          <Hi>ทุกสัปดาห์</Hi> และพี่ๆ เห็นลูปของทุกทีม
        </Line>
      </>
    ),
  },
  {
    id: "map",
    body: (
      <>
        <Big>
          {MAP_INTRO.steps[0].title}
          <br />
          <Hi>{MAP_INTRO.steps[1].title}</Hi>
        </Big>
        <div className="mt-[4vh] grid grid-cols-2 gap-[2vw] md:grid-cols-4">
          {ZONES.map((zone) => (
            <div key={zone} className="rounded-2xl border border-white/15 p-[1.4vw]">
              {STATIONS.filter((s) => s.planet === zone).map((s) => (
                <p key={s.n} className="py-[0.6vh] text-[clamp(0.85rem,1.4vw,1.3rem)] leading-snug">
                  <span className="tabular-nums" style={{ color: ACCENT }}>
                    {s.n}
                  </span>{" "}
                  {s.question}
                </p>
              ))}
            </div>
          ))}
        </div>
        <Line muted>passionseed.org/shift-high/map</Line>
      </>
    ),
  },
  {
    id: "belts",
    body: (
      <>
        <Line muted>ระหว่างทางมี 3 ด่าน เป็นจุดเช็ก ไม่ใช่กำแพง</Line>
        <Steps items={BELTS.map((belt) => belt.question)} />
      </>
    ),
  },
  {
    id: "pace",
    body: (
      <>
        <Big>
          {SHIP_RULE.before}
          <br />
          <Hi>{SHIP_RULE.em}</Hi>
        </Big>
        <Line muted>{PACE}</Line>
      </>
    ),
  },
  {
    id: "onboard",
    body: (
      <>
        <Line muted>ทำกันตอนนี้เลย</Line>
        <Big>เอายานขึ้นแผนที่</Big>
        <Steps
          items={[
            <>
              ล็อกอินที่ <Hi>passionseed.org</Hi>
            </>,
            <>
              เปิด <Hi>passionseed.org/shift-high/map</Hi>
            </>,
            "บอกพี่ว่าทีมยังตอบสถานีไหนไม่ได้",
            "พี่วางยานให้ แล้วเช็กว่าเห็นยานตัวเอง",
          ]}
        />
      </>
    ),
  },
  {
    id: "stuck",
    body: (
      <>
        <Big>
          ติด = <Hi>ปกติ</Hi>
        </Big>
        <Line>ไอเดียไม่เวิร์ก เปลี่ยนได้ นั่นคือการ pivot</Line>
        <Line>
          จอดยานที่<Hi>โซนอันตราย</Hi> พี่จะเห็นแล้วเข้าไปช่วย
        </Line>
        <Line muted>โซนอันตรายเปิดบนแผนที่ 4 ม.ค. ก่อนหน้านั้นบอกพี่ในห้องทีมได้เลย</Line>
      </>
    ),
  },
  {
    id: "partners",
    body: (
      <>
        <Big>
          ขาดเพื่อนร่วมทีม
          <br />
          หรืออยากได้<Hi>พาร์ทเนอร์</Hi>
        </Big>
        <Line>บอกพี่ เราช่วยหาให้</Line>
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
      <>
        <Big>ถามได้เลย</Big>
        <Wordmark className="mt-[6vh] block text-[clamp(1.2rem,2.4vw,2rem)]" />
      </>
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

  return (
    <main
      className="relative flex min-h-[100dvh] cursor-pointer select-none flex-col justify-center bg-[#0b0b0c] px-[7vw] py-[8vh] text-white"
      style={{ fontFamily: "var(--font-noto-sans-thai), var(--font-libre-franklin), sans-serif" }}
      onClick={(event) => go(event.clientX < window.innerWidth / 3 ? -1 : 1)}
    >
      <section key={SLIDES[index].id} aria-live="polite" className="max-w-[86vw]">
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
