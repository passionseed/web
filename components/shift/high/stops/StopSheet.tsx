"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";

import sky from "@/components/shift/high/map/sky.module.css";
import { Block, Checks } from "@/components/shift/high/map/SkySheet";
import { BONUS_STATIONS, GREEN_STOP, lessonHref, SAFETY_FIRST, type Stop, STOPS, STOPS_COPY, VISIT_STOPS } from "@/lib/content/shift-high/stops";
import type { Station } from "@/lib/content/shift-high/types";
import { boardHref, type StopView, type Work, workAt } from "@/lib/shift-high/stopView";
import { mindsAt, piecesAt, sampleWork } from "@/lib/shift-high/stopWorkSample";

import { Asking, Ways } from "./Meeting";
import { SafetyRules } from "./SafetyRules";
import { StopArea } from "./StopArea";
import { CANVAS, StopCanvas } from "./StopCanvas";
import s from "./stops.module.css";
import { stopLabel, stopState } from "./StopsScene";

const { board: BOARD, note: NOTE } = STOPS_COPY;
const LOCKED = STOPS_COPY.partner.locked;

export function StopHead({ stop, view }: { stop: Stop; view: StopView }) {
  const state = stopState(stop.n, view.station);
  const label = state === "here" && view.work === "sent" ? BOARD.sent : stopLabel(stop, view);
  return (
    <div className={sky.headMain}>
      <span className={sky.stationNo}>{stop.n}</span>
      <div>
        <h2 className={sky.sheetTitle}>{stop.question}</h2>
        <p className={sky.sheetMeta}>{`สถานี ${stop.n} จาก ${STOPS.length} · ${label}`}</p>
      </div>
    </div>
  );
}

/** The team's area for this stop, and the way to it. The answer is made there, never in this panel. */
function BoardDoor({ stop, view, work }: { stop: number; view: StopView; work: Work }) {
  const count = piecesAt(stop, work, view.place === null).length;
  return (
    <section className={s.door} aria-label="บอร์ดของทีม">
      <Link href={boardHref(view, stop)} className={`${sky.btn} ${s.open}`}>
        {BOARD.open[work]}
      </Link>
      <p className={s.forms}>{BOARD.forms}</p>
      {/* The button goes to the same place, so the picture is left out of the tab order. */}
      {(count > 0 || view.canvas === stop) && (
        <Link href={boardHref(view, stop)} className={s.picture} tabIndex={-1} aria-hidden="true">
          <StopArea stop={stop} work={work} solo={view.place === null} canvas={view.canvas === stop} />
        </Link>
      )}
      <p className="sr-only">{count ? `ตอนนี้มี ${count} ชิ้นบนบอร์ด` : "ยังไม่มีใครใส่อะไร"}</p>
    </section>
  );
}

/** Optional: one tap puts the stop's canvas in the team's area. */
function CanvasOffer({ stop, view }: { stop: number; view: StopView }) {
  return (
    <Link href={boardHref({ ...view, canvas: stop }, stop)} className={s.canvasOffer}>
      <svg viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`} aria-hidden="true">
        <StopCanvas stop={stop} />
      </svg>
      <span>
        {BOARD.canvas}
        <small>{BOARD.canvasOptional}</small>
      </span>
    </Link>
  );
}

/** Each member's own way through this stop. The whole team sees every one. */
function Minds({ stop, work, solo }: { stop: number; work: Work; solo: boolean }) {
  const minds = mindsAt(stop, work, solo);
  return (
    <section className={s.part}>
      <h3>{NOTE.ask}</h3>
      {minds.length === 0 && <p className={s.quiet}>{NOTE.none}</p>}
      {minds.map((mind) => (
        <div key={mind.by} className={s.mind}>
          <i aria-hidden="true">{mind.by}</i>
          <p>
            <span className="sr-only">{`เพื่อน ${mind.by} `}</span>
            <span className={s.quiet}>{NOTE.first} </span>
            {mind.first}
            <br />
            <span className={s.quiet}>{NOTE.now} </span>
            {mind.now ?? NOTE.same}
          </p>
        </div>
      ))}
    </section>
  );
}

/** The two checks as boxes the team ticks for itself. Sending work never ticks them. Kept while the sheet is open only: this page saves nothing. */
function TwoChecks({ stop }: { stop: Stop }) {
  const [done, setDone] = useState(() => stop.checks.map(() => false));
  const toggle = (i: number) => setDone(done.map((on, k) => (k === i ? !on : on)));
  return (
    <section className={s.part}>
      <h3>ผ่านสถานีนี้เมื่อ</h3>
      <Checks items={stop.checks} done={done} toggle={toggle} />
      {stop.honest && <p className={s.quiet}>{stop.honest}</p>}
    </section>
  );
}

/** What the team sent at the stops before this one, newest first. */
function Trail({ before, view }: { before: number; view: StopView }) {
  const sent = STOPS.filter((stop) => stop.n < before && workAt(view, stop.n) === "sent").reverse();
  if (sent.length === 0) return null;
  return (
    <section className={s.part}>
      <h3>{BOARD.trail}</h3>
      <ul className={s.trail}>
        {sent.map((stop) => (
          <li key={stop.n}>
            <Link href={boardHref(view, stop.n)}>
              <i aria-hidden="true">{stop.n}</i>
              <span>
                <small>{stop.question}</small>
                {sampleWork(stop.n, view.place === null).answer}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The lessons for this stop's first step. They open beside the map, so nobody loses their place. */
function Lessons({ stop }: { stop: Stop }) {
  if (!stop.lessons) return null;
  return (
    <ul className={s.lessons}>
      {stop.lessons.map((lesson) => (
        <li key={lesson.id}>
          <a href={lessonHref(lesson.id)} target="_blank" rel="noreferrer">
            {lesson.label}
            {lesson.name && <small>{lesson.name}</small>}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Fold({ label, open, children }: { label: string; open?: boolean; children: ReactNode }) {
  return (
    <details className={s.fold} open={open}>
      <summary>{label}</summary>
      {children}
    </details>
  );
}

/** One stop: what to do now, the door to the team's board, each member's journey, the checks, then help. */
export function StopBody({ stop, view }: { stop: Stop; view: StopView }) {
  const work = workAt(view, stop.n);
  // A visit waits until staff have checked the place.
  const locked = stop.n === 2 && view.place !== null && !view.place.checked;
  return (
    <>
      <p className={s.doNow}>
        <small>{STOPS_COPY.first}</small>
        {stop.seed.now}
      </p>
      <BoardDoor stop={stop.n} view={view} work={work} />
      {!stop.how && <Lessons stop={stop} />}
      {stop.how && (
        <Fold label={stop.how.label} open={work !== "sent"}>
          <ol className={s.how}>
            {stop.how.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {stop.how.more ? (
            <Fold label={stop.how.more.label}>
              <ol className={s.how}>
                {stop.how.more.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <Lessons stop={stop} />
            </Fold>
          ) : (
            <Lessons stop={stop} />
          )}
        </Fold>
      )}
      {/* Must be read before meeting anyone, so it starts open where the team first goes out. */}
      {stop.care && (
        <Fold label="ก่อนไปเจอใคร" open={SAFETY_FIRST.includes(stop.n)}>
          <SafetyRules extra={stop.care} />
        </Fold>
      )}
      {work !== "sent" && view.canvas !== stop.n && <CanvasOffer stop={stop.n} view={view} />}
      <Minds stop={stop.n} work={work} solo={view.place === null} />
      <TwoChecks stop={stop} />
      <Trail before={stop.n} view={view} />
      {VISIT_STOPS.includes(stop.n) && (
        <Fold label={STOPS_COPY.ways} open={stop.n === view.station}>
          <Ways />
        </Fold>
      )}
      {locked ? (
        <Fold label={LOCKED.title} open>
          <p>{LOCKED.text}</p>
        </Fold>
      ) : (
        <Fold label={STOPS_COPY.say.label}>
          <Asking stop={stop} />
        </Fold>
      )}
      <Fold label={STOPS_COPY.next.label}>
        <p>{stop.seed.next}</p>
        <p>{`${STOPS_COPY.next.asks}: ${stop.asks}`}</p>
      </Fold>
      <Fold label="ติดอยู่?">
        <p>{stop.stuck}</p>
      </Fold>
      {stop.n === GREEN_STOP && (
        <Fold label={STOPS_COPY.green.label} open={view.green}>
          <p className={s.green} data-on={view.green ? "true" : "false"}>
            <i aria-hidden="true" />
            {view.green ? STOPS_COPY.green.earned : "ยังไม่ได้"}
          </p>
          <p>{STOPS_COPY.green.how}</p>
        </Fold>
      )}
      <p className={s.origin}>
        {`สำหรับคนตรวจตัวอย่าง: งานบนบอร์ดเป็นเรื่องสมมติ ${stop.from.length ? `มาจากสถานีเดิม ${stop.from.join(" + ")}` : "สถานีนี้ใหม่ ไม่มีในแผนที่เดิม"}`}
      </p>
    </>
  );
}

const isBonus = (n: number) => BONUS_STATIONS.includes(n);

export function ExtraHead({ station }: { station: Station }) {
  return (
    <div className={sky.headMain}>
      <div>
        <h2 className={sky.sheetTitle}>{isBonus(station.n) ? station.question : STOPS_COPY.habit.title}</h2>
        <p className={sky.sheetMeta}>{isBonus(station.n) ? STOPS_COPY.bonus.label : STOPS_COPY.habit.label}</p>
      </div>
    </div>
  );
}

/** A bonus shows the old station's own checks; the weekly loop has its own three steps. */
export function ExtraBody({ station }: { station: Station }) {
  const { habit, bonus } = STOPS_COPY;
  const extra = isBonus(station.n)
    ? { when: bonus.when, label: "สิ่งที่ทีมจะได้", lines: station.cleared, why: station.soWhat }
    : { when: habit.when, label: "ทำ 3 อย่างนี้", lines: habit.steps, why: habit.why };
  return (
    <>
      <p className={sky.rule}>{extra.when}</p>
      <Block kind="goal" label={extra.label}>
        <ul className={s.care}>
          {extra.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Block>
      <Block kind="why" label="ทำไมต้องทำ">
        <p className={sky.brief}>{extra.why}</p>
      </Block>
      <p className={s.origin}>{`สำหรับคนตรวจตัวอย่าง: ${isBonus(station.n) ? "คือ" : "มาแทน"}สถานีเดิม ${station.n}`}</p>
    </>
  );
}
