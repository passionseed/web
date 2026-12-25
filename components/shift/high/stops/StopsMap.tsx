"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import sky from "@/components/shift/high/map/sky.module.css";
import { ShipArt, SkyDefs } from "@/components/shift/high/map/SkyScene";
import { Sheet, type Snap } from "@/components/shift/high/map/SkySheet";
import { SkySpace } from "@/components/shift/high/map/SkySpace";
import { stationByN } from "@/lib/content/shift-high";
import { BONUS_STATIONS, HABIT_STATION, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { mapHref, readView, type StopView, WORKS } from "@/lib/shift-high/stopView";

import { PartnerTrail } from "./PartnerTrail";
import s from "./stops.module.css";
import { STOPS_SKY, StopsScene } from "./StopsScene";
import { ExtraBody, ExtraHead, StopBody, StopHead } from "./StopSheet";

/** Obviously not a real team. */
const SAMPLE_TEAM = "ทีมสมมติ";

/** The other made-up teams a reviewer can look at. */
const OTHERS = [
  { team: "idea", label: "มีแค่ไอเดีย" },
  { team: "wait", label: "รอตรวจที่" },
  { team: "solo", label: "ยังไม่มีพาร์ตเนอร์" },
  { team: "green", label: "พาร์ตเนอร์ใช้เองแล้ว" },
];

/** One blend from the page's blue to near black: the sky has no zones to lean on. It ends on the same dark as the foot of the page. */
const LIGHT = "linear-gradient(to bottom, rgba(10, 52, 242, 0) 0%, rgba(10, 52, 242, 0.24) 12%, rgba(10, 46, 226, 0.16) 45%, rgba(0, 4, 26, 0.55) 80%, rgba(0, 0, 4, 0.94) 100%)";

/** Below this width the panel rises from the bottom (SkySheet). */
const PHONE = "(max-width: 899px)";

/** What the sheet shows: one of the 7 stops, or an old station kept as a bonus or a weekly habit. */
type Shown = { kind: "stop" | "extra"; n: number };

/** The 7-stop map: what to do now first, then the way there, then the extras. */
export function StopsMap({ view }: { view: StopView }) {
  const { station, green } = view;
  const [shown, setShown] = useState<Shown | null>(view.stop ? { kind: "stop", n: view.stop } : null);
  const [open, setOpen] = useState(view.stop !== null);
  const [snap, setSnap] = useState<Snap>("half");
  const svgRef = useRef<SVGSVGElement>(null);
  const now = STOPS[station - 1];

  /** Brings a stop's planet to the middle of what the open panel leaves free: above it on a phone, beside it on a wide screen. */
  const reveal = useCallback((n: number, behavior: ScrollBehavior) => {
    const box = svgRef.current?.querySelector(`[data-stop="${n}"]`)?.getBoundingClientRect();
    if (!box) return;
    const nav = parseFloat(getComputedStyle(svgRef.current!).getPropertyValue("--site-nav-h")) || 0;
    const bottom = window.matchMedia(PHONE).matches ? window.innerHeight / 2 : window.innerHeight;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: window.scrollY + box.top + box.height / 2 - (nav + bottom) / 2, behavior: still ? "auto" : behavior });
  }, []);

  const show = (next: Shown) => {
    setShown(next);
    setSnap("half");
    setOpen(true);
    if (next.kind === "stop") reveal(next.n, "smooth");
  };
  const close = () => setOpen(false);

  // A link straight to a stop starts at its planet.
  useEffect(() => {
    if (view.stop) reveal(view.stop, "auto");
  }, [view.stop, reveal]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const stop = shown?.kind === "stop" ? STOPS[shown.n - 1] : undefined;
  const extra = shown?.kind === "extra" ? stationByN(shown.n) : undefined;

  return (
    <div className={s.column} data-open={open ? "true" : undefined}>
      <h1 className={m.title}>{STOPS_COPY.title}</h1>
      <p className={m.lead}>{STOPS_COPY.lead}</p>
      <SkyDefs />
      <div className={s.sample}>
        <p>ตัวอย่างจากทีมสมมติ ข้อความยังเป็นฉบับร่าง</p>
        <nav aria-label="เลือกตัวอย่าง">
          {WORKS.map((work) => (
            <Link key={work} href={mapHref({ ...readView({}), work, stop: 3 })} scroll={false} aria-current={view.team === "base" && view.work === work ? "page" : undefined}>
              {STOPS_COPY.board.works[work]}
            </Link>
          ))}
          {OTHERS.map(({ team, label }) => (
            <Link key={team} href={mapHref(readView({ team }))} scroll={false} aria-current={view.team === team ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
      </div>

      <section className={s.now} data-behind={open ? "true" : undefined} aria-label="สิ่งที่ต้องทำตอนนี้">
        <div className={s.nowTop}>
          <ShipArt className={s.nowShip} />
          <p>{`ยานอยู่สถานี ${station} จาก ${STOPS.length}`}</p>
        </div>
        <h2>{now.question}</h2>
        <p className={s.nowDo}>
          <b>{STOPS_COPY.first}</b>
          {now.seed.now}
        </p>
        <button type="button" onClick={() => show({ kind: "stop", n: station })}>
          เปิดสถานีนี้
        </button>
      </section>

      <div className={s.partner}>
        <PartnerTrail stop={station} place={view.place} proven={view.proven} confirmed={view.confirmed} />
      </div>

      {/* The weekly loop sits with what to do now, not under the map: it runs from week 1. */}
      <button type="button" className={s.loop} onClick={() => show({ kind: "extra", n: HABIT_STATION })}>
        <span>
          <small>{STOPS_COPY.habit.label}</small>
          {STOPS_COPY.habit.title}
        </span>
        <Chevron />
      </button>

      <div className={`${sky.stage} ${s.stage}`}>
        <SkySpace sky={STOPS_SKY} light={LIGHT} className={s.space} />
        <svg ref={svgRef} className={sky.sky} viewBox={`0 0 ${STOPS_SKY.w} ${STOPS_SKY.h}`} role="group" aria-label={`แผนที่ SHIFT High ${STOPS.length} สถานี`}>
          <StopsScene station={station} record={view.record} green={green} proven={view.proven} confirmed={view.confirmed} team={SAMPLE_TEAM} selected={open && stop ? stop.n : null} onSelect={(n) => show({ kind: "stop", n })} />
        </svg>
      </div>
      {/* In the page, not floating over it: a floating button covers the stops' names on a phone. */}
      <button type="button" className={s.toShip} onClick={() => reveal(station, "smooth")}>
        <ShipArt className={s.toShipArt} />
        กลับไปที่ยานเรา
      </button>

      <section className={s.extras}>
        <h2>{STOPS_COPY.bonus.label}</h2>
        <p>{STOPS_COPY.bonus.when}</p>
        {BONUS_STATIONS.map((n) => (
          <button key={n} type="button" onClick={() => show({ kind: "extra", n })}>
            {stationByN(n)?.question}
            <Chevron />
          </button>
        ))}
      </section>

      <div className={s.panel}>
        <Sheet
          open={open}
          snap={snap}
          onSnap={setSnap}
          onClose={close}
          label={stop?.question ?? extra?.question ?? "รายละเอียด"}
          contentKey={shown ? `${shown.kind}${shown.n}` : null}
          head={
            <>
              {stop && <StopHead stop={stop} view={view} />}
              {extra && <ExtraHead station={extra} />}
            </>
          }
        >
          {stop && <StopBody key={stop.n} stop={stop} view={view} />}
          {extra && <ExtraBody key={extra.n} station={extra} />}
        </Sheet>
      </div>
    </div>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
