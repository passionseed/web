"use client";

import { Lasso, Send, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { boardHref, mapHref, type StopView, workAt, WORKS } from "@/lib/shift-high/stopView";
import { MEMBERS, mindsAt, piecesAt, VIEWER } from "@/lib/shift-high/stopWorkSample";

import s from "./board.module.css";
import { StopArea } from "./StopArea";

const { board: BOARD, note: NOTE } = STOPS_COPY;

/** The viewer's own note. Typing stays on this screen: the preview saves nothing. */
function MyNote() {
  const [text, setText] = useState("");
  return (
    <label className={s.mine}>
      <b>{`โน้ตของเรา (เพื่อน ${VIEWER})`}</b>
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={NOTE.ask} />
    </label>
  );
}

/** One note per member, side by side. Nobody's is hidden from the rest of the team. */
function MemberNotes({ stop, view }: { stop: number; view: StopView }) {
  const work = workAt(view, stop);
  const minds = mindsAt(stop, work, view.place === null);
  return (
    <div className={s.minds}>
      <h3>{NOTE.ask}</h3>
      {MEMBERS.map((member) => {
        const mind = minds.find((one) => one.by === member);
        if (mind) {
          return (
            <p key={member} className={s.mind}>
              <b>{`เพื่อน ${member}`}</b>
              {`${NOTE.first} ${mind.first}`}
              <br />
              {`${NOTE.now} ${mind.now ?? NOTE.same}`}
            </p>
          );
        }
        if (member === VIEWER && stop === view.station) return <MyNote key={member} />;
        return (
          <p key={member} className={s.blank}>
            <b>{`เพื่อน ${member}`}</b>
            ยังว่าง
          </p>
        );
      })}
    </div>
  );
}

/** Another stop's area, partly in view beside this one, as on one long board. */
function Neighbour({ stop, view }: { stop: number; view: StopView }) {
  const found = STOPS.find((one) => one.n === stop);
  if (!found) return <div className={s.neighbour} aria-hidden="true" />;
  return (
    <Link className={s.neighbour} href={boardHref(view, stop)} aria-label={`ไปที่พื้นที่สถานี ${stop}`}>
      <span className={s.areaName}>{`${stop}. ${found.question}`}</span>
      <StopArea stop={stop} work={workAt(view, stop)} solo={view.place === null} canvas={view.canvas === stop} />
    </Link>
  );
}

/** The live board's answer bar, acted out: the loop draws itself here, on the real board the team draws it. */
function AnswerBar({ stop, view, looped, onLoop }: { stop: number; view: StopView; looped: boolean; onLoop: (on: boolean) => void }) {
  const work = workAt(view, stop);
  const count = piecesAt(stop, work, view.place === null).length + mindsAt(stop, work, view.place === null).length;
  const canSend = stop === view.station && work === "working";
  return (
    <div className={s.bar} role="status">
      {looped ? (
        <>
          <span className={s.barText}>{`ส่ง ${count} ชิ้น เป็นคำตอบสถานี ${stop}`}</span>
          <Link className={s.barSend} href={boardHref({ ...view, work: "sent" }, stop)}>
            <Send size={14} aria-hidden="true" />
            ส่ง
          </Link>
          <button type="button" className={s.barClose} onClick={() => onLoop(false)} aria-label="ยกเลิก">
            <X size={16} aria-hidden="true" />
          </button>
        </>
      ) : (
        <>
          <PlanetIcon station={stop} size={22} />
          <span className={s.barText}>
            <b>{`สถานี ${stop}`}</b>
            {` · ${STOPS[stop - 1].question}`}
          </span>
          {work === "sent" && <span className={s.barDone}>{BOARD.sent}</span>}
          {canSend && (
            <button type="button" className={s.barSend} onClick={() => onLoop(true)}>
              <Lasso size={14} aria-hidden="true" />
              ส่งคำตอบ
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** A made-up picture of the team's board at one stop's area, with or without the optional canvas. */
export function StopBoard({ stop, view }: { stop: number; view: StopView }) {
  const [looped, setLooped] = useState(false);
  const work = workAt(view, stop);
  const hasCanvas = view.canvas === stop;
  return (
    <main className={s.board}>
      <header className={s.top}>
        <Link className={s.back} href={mapHref({ ...view, stop })}>
          กลับไปสถานี {stop}
        </Link>
        <AnswerBar stop={stop} view={view} looped={looped} onLoop={setLooped} />
      </header>

      <div className={s.row}>
        <Neighbour stop={stop - 1} view={view} />
        <section className={s.here} aria-label={`พื้นที่สถานี ${stop}`}>
          <h1 className={s.areaName}>{`${stop}. ${STOPS[stop - 1].question}`}</h1>
          <div className={s.frame} data-looped={looped || work === "sent" ? "true" : "false"}>
            <StopArea stop={stop} work={work} solo={view.place === null} canvas={hasCanvas} />
            <MemberNotes stop={stop} view={view} />
          </div>
          <Link className={s.canvasToggle} href={boardHref({ ...view, canvas: hasCanvas ? null : stop }, stop)} scroll={false}>
            {hasCanvas ? BOARD.canvasOff : `${BOARD.canvas} (${BOARD.canvasOptional})`}
          </Link>
        </section>
        <Neighbour stop={stop + 1} view={view} />
      </div>

      <footer className={s.sample}>
        <p>ตัวอย่างบอร์ดของทีมสมมติ ไม่มีอะไรถูกบันทึก</p>
        <nav aria-label="เลือกตัวอย่าง">
          {WORKS.map((one) => (
            <Link key={one} href={boardHref({ ...view, work: one }, view.station)} aria-current={stop === view.station && view.work === one ? "page" : undefined}>
              {BOARD.works[one]}
            </Link>
          ))}
        </nav>
      </footer>
    </main>
  );
}
