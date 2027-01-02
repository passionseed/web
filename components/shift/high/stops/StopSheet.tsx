"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";

import sky from "@/components/shift/high/map/sky.module.css";
import { Block, Checks } from "@/components/shift/high/map/SkySheet";
import { BONUS_STATIONS, GREEN_STOP, lessonHref, type Stop, STOPS, STOPS_COPY, VISIT_STOPS, type Way } from "@/lib/content/shift-high/stops";
import type { Station } from "@/lib/content/shift-high/types";
import { boardHref, type StopView, type Work, workAt } from "@/lib/shift-high/stopView";
import { mindsAt, piecesAt, sampleWork } from "@/lib/shift-high/stopWorkSample";

import { Asking, Ways } from "./Meeting";
import { SafetyRules } from "./SafetyRules";
import { StopArea } from "./StopArea";
import { ChangeWay, PickWay, StopSteps, wayOf } from "./StopSteps";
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
        <h2 className={sky.sheetTitle}>{stop.go}</h2>
        <p className={sky.sheetMeta}>{label}</p>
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
                <small>{stop.go}</small>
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

function Fold({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className={s.fold}>
      <summary>{label}</summary>
      {children}
    </details>
  );
}

/** One stop: three short steps, the door to the team's board, the safety rules at a glance. The rest is folded. */
export function StopBody({ stop, view }: { stop: Stop; view: StopView }) {
  const work = workAt(view, stop.n);
  const solo = view.place === null;
  // Kept while the panel is open only: this page saves nothing.
  const [picked, setPicked] = useState<Way["id"]>();
  const way = wayOf(stop, picked);
  const picking = stop.n === view.station && work === "empty" && stop.ways !== undefined && !way;
  // A visit waits until staff have checked the place.
  const locked = stop.n === 2 && view.place !== null && !view.place.checked;
  return (
    <>
      <div className={s.inset}>
        {picking && stop.ways ? <PickWay ways={stop.ways} onPick={setPicked} /> : <StopSteps stop={stop} way={way} />}
        {way && <ChangeWay onChange={() => setPicked(undefined)} />}
        {locked && <p className={s.wait}>ทีมงานกำลังตรวจที่นี่ ยังไม่ไปนะ</p>}
      </div>
      {!picking && <BoardDoor stop={stop.n} view={view} work={work} />}
      {stop.care && (
        <div className={s.inset}>
          <SafetyRules extra={stop.care} />
        </div>
      )}
      {locked ? (
        <Fold label={LOCKED.title}>
          <p>{LOCKED.text}</p>
        </Fold>
      ) : (
        <Fold label="พูดกับเขายังไง">
          <Asking stop={stop} say={way?.say} />
        </Fold>
      )}
      {VISIT_STOPS.includes(stop.n) && (
        <Fold label="ไปที่นั่นไม่ได้ทำไง">
          <Ways />
        </Fold>
      )}
      {stop.how && (
        <Fold label={stop.how.label}>
          <How steps={stop.how.steps} />
          {stop.how.more && (
            <Fold label={stop.how.more.label}>
              <How steps={stop.how.more.steps} />
            </Fold>
          )}
        </Fold>
      )}
      <Fold label="แบบไหนถึงผ่าน">
        <TwoChecks stop={stop} />
        <p>{`${STOPS_COPY.next.asks}: ${stop.asks}`}</p>
        <p>{stop.seed.next}</p>
      </Fold>
      <Fold label="ติดอยู่ ช่วยหน่อย">
        <p>{`${STOPS_COPY.first}: ${stop.seed.now}`}</p>
        <p>{stop.stuck}</p>
        <Lessons stop={stop} />
        {work !== "sent" && view.canvas !== stop.n && <CanvasOffer stop={stop.n} view={view} />}
      </Fold>
      {(stop.n > 1 || work !== "empty") && (
        <Fold label="ที่ทีมทำไว้">
          <Minds stop={stop.n} work={work} solo={solo} />
          <Trail before={stop.n} view={view} />
        </Fold>
      )}
      {stop.n === GREEN_STOP && (
        <Fold label={STOPS_COPY.green.label}>
          <p className={s.green} data-on={view.green ? "true" : "false"}>
            <i aria-hidden="true" />
            {view.green ? STOPS_COPY.green.earned : "ยังไม่ได้"}
          </p>
          <p>{STOPS_COPY.green.how}</p>
        </Fold>
      )}
    </>
  );
}

const How = ({ steps }: { steps: readonly string[] }) => (
  <ol className={s.how}>
    {steps.map((step) => (
      <li key={step}>{step}</li>
    ))}
  </ol>
);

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
  const { habit } = STOPS_COPY;
  const extra = isBonus(station.n)
    ? { label: "สิ่งที่ทีมจะได้", lines: station.cleared, why: station.soWhat }
    : { label: "ทำ 3 อย่างนี้", lines: habit.steps, why: habit.why };
  return (
    <>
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
    </>
  );
}
