"use client";

import Link from "next/link";
import { useState } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import m from "@/components/shift/high/map/map.module.css";
import { Flight } from "@/components/shift/high/team/Flight";
import t from "@/components/shift/high/team/team.module.css";
import type { Block } from "@/lib/content/shift-high/blocks";
import { PartnerTrail } from "@/components/shift/high/stops/PartnerTrail";
import { STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { dayLine, focusOf, hasNewWork, lastNote, lastSend, LAST_STOP, LINE_MAX, type LoopTeam, nextStep, provenStops, repairOf, slotLabel, stopRecord, waitingFor, workStop } from "@/lib/shift-high/loop";
import { rocketColors } from "@/lib/shift-high/rocket";
import { cleanLine } from "@/lib/shift-high/teams";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import { LineBox } from "./LineBox";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { NoteView } from "./NoteView";
import { RiskiestBlock } from "./RiskiestBlock";

/** The student side: where the team is, the one thing to do now, then what it has done so far. */
export function TeamHome() {
  const { mine: team } = useLoop();
  const note = lastNote(team);
  return (
    <>
      <h1 className={m.title}>{team.name}</h1>
      <p className={s.goal}>{team.goal}</p>
      <div className={s.lead}>
        <NowCard key={`${team.stop}-${team.sends.length}-${team.notes.length}`} team={team} />
        <div className={s.why}>
          <PartnerTrail stop={team.stop} place={team.place} proven={provenStops(team)} confirmed={team.confirmed} />
          <RiskiestBlock team={team} />
        </div>
      </div>

      <div className={s.flight}>
        <Flight station={team.stop}>
          <Rocket className={t.rocket} design={rocketColors(1234567)} idPrefix="loop-rocket" />
        </Flight>
      </div>

      <div className={t.columns}>
        <div>
          {note && (
            <section className={t.section}>
              <h2 className={t.h}>โน้ตล่าสุดจากพี่</h2>
              {/* The card already says the one thing, unless the team swapped it. */}
              <NoteView note={note} foundation={team.foundation} hide={note.oneThing === team.focus?.text ? ["oneThing", "when"] : []} />
            </section>
          )}
        </div>
        <div>
          {!team.finished && (
            <section className={t.section}>
              <h2 className={t.h}>คุยกับพี่ครั้งต่อไป</h2>
              <p>{team.talk ? slotLabel(team.talk) : "ยังไม่ได้จอง"}</p>
              <Link className={s.link} href={LOOP_ROUTES.book}>
                {team.talk ? "เปลี่ยนเวลา" : "ดูเวลาว่าง"}
              </Link>
            </section>
          )}
          <details className={s.fold}>
            <summary>ที่ทีมส่งมาแล้ว</summary>
            <Progress team={team} />
          </details>
          <details className={s.fold}>
            <summary>{STOPS_COPY.habit.label}</summary>
            <p className={s.strong}>{STOPS_COPY.habit.title}</p>
            <ol className={s.list}>
              {STOPS_COPY.habit.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </details>
        </div>
      </div>
    </>
  );
}

/** One thing to do now, one main button. What the button does comes from nextStep (lib/shift-high/loop.ts). */
function NowCard({ team }: { team: LoopTeam }) {
  const { added } = useLoop();
  const step = nextStep(team);
  const stop = STOPS[team.stop - 1];
  if (step === "finished") {
    return (
      <section className={s.now}>
        <p className={s.nowWhere}>พี่ดูสถานี {LAST_STOP} แล้ว ผ่าน</p>
        <h2>เอาไปเล่าให้คนจริงฟังต่อได้เลย</h2>
      </section>
    );
  }
  // Fixing an earlier block: say so and why, or the task looks like it belongs to the stop the ship is at.
  const sentRepair = team.focus !== null && lastSend(team)?.lastThing?.text === team.focus.text;
  const wentBack = repairOf(team);
  const waiting = waitingFor(team);
  return (
    <section className={s.now} aria-label="สิ่งที่ต้องทำตอนนี้">
      <p className={s.nowWhere}>
        {`สถานี ${team.stop} จาก ${LAST_STOP}`}
        <span>{wentBack ? `กลับไปเช็กเรื่อง ${wentBack.name}` : stop.question}</span>
      </p>
      {step === "book" ? (
        <>
          <h2>ส่งงานแล้ว จองเวลาคุยกับพี่</h2>
          <p>{afterSend(team)}</p>
          <Link className={s.nowBtn} href={LOOP_ROUTES.book}>
            เลือกเวลาคุย
          </Link>
        </>
      ) : (
        <>
          {wentBack && <p className={s.nowWhy}>{whyBack(team, wentBack)}</p>}
          <Focus team={team} />
          {step === "talk" && team.talk && (
            <p className={s.nowTalk}>
              <b>คุยกับพี่ {slotLabel(team.talk)}</b>
              <span>{sentRepair ? "ส่งงานนี้ให้พี่แล้ว เจออะไรเพิ่ม เก็บไว้เล่าวันคุย" : "คุยทั้งทีมบน Discord"}</span>
              <Link href={LOOP_ROUTES.book}>เปลี่ยนเวลา</Link>
            </p>
          )}
          {step === "talk" && waiting && <p className={s.nowWhy}>{afterSend(team)}</p>}
          {step === "send" ? (
            // Nothing new on the board yet means there is nothing to send: the board comes first.
            <Link className={s.nowBtn} href={hasNewWork(team, added) ? LOOP_ROUTES.send : LOOP_ROUTES.board(workStop(team))}>
              {hasNewWork(team, added) ? "ทำแล้ว ส่งให้พี่ดู" : "เปิดบอร์ดของทีม"}
            </Link>
          ) : (
            <Link className={s.nowBtn} href={LOOP_ROUTES.stop(workStop(team))}>
              ทำต่อระหว่างรอคุย
            </Link>
          )}
        </>
      )}
      {waiting && (
        <Link className={s.nowLink} href={LOOP_ROUTES.send}>
          เกิดขึ้นแล้ว ส่งพร้อมบอกวัน
        </Link>
      )}
      {(step === "send" || (step === "book" && waiting)) && (
        <Link className={s.nowLink} href={LOOP_ROUTES.stop(workStop(team))}>
          ดูวิธีทำสถานีนี้
        </Link>
      )}
    </section>
  );
}

/** Why the team is sent back, in one line and in the mentor's own words where there are any. DRAFT */
function whyBack(team: LoopTeam, block: Block): string {
  const { verdict } = team.foundation[block.id];
  if (team.focus?.by === "team") return "ทีมเลือกกลับมาเช็กเรื่องนี้เอง";
  if (verdict?.kind === "questioned" && verdict.why) return `เพราะ ${verdict.why}`;
  return `พี่ยังไม่เห็น: ${lastNote(team)?.unseen}`;
}

function afterSend(team: LoopTeam): string {
  const send = lastSend(team);
  if (send?.status === "waiting") return "สถานีสุดท้ายต้องให้พี่ดูก่อนถึงจะผ่าน";
  const waiting = waitingFor(team);
  if (waiting) return `ยานรออยู่สถานี ${team.stop} จนกว่าทีมจะบอกว่า${waiting}`;
  // Work on an earlier block leaves the ship where it is.
  const ship = send?.block ? `ยานยังอยู่สถานี ${team.stop}` : `ยานไปสถานี ${team.stop} แล้ว`;
  return `${ship} ทำต่อได้เลยระหว่างรอคุย`;
}

/** The one thing, which the team may swap for its own. A swap ends an agreed repair. */
function Focus({ team }: { team: LoopTeam }) {
  const { update } = useLoop();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(focusOf(team));
  // The one thing may have changed on the foundation page since this was drawn.
  const edit = () => {
    setText(focusOf(team));
    setEditing(true);
  };
  const save = () => {
    const line = cleanLine(text, LINE_MAX);
    if (!line) return;
    update(team.id, (old) => ({ ...old, focus: { text: line, when: null, by: "team", block: null } }));
    setEditing(false);
  };
  if (editing) {
    return (
      <div className={s.focusEdit}>
        <label>
          ทีมจะทำอะไรก่อน 1 อย่าง
          <LineBox value={text} rows={3} onChange={(e) => setText(e.target.value)} />
        </label>
        <button type="button" className={s.nowLink} onClick={save}>
          ใช้อันนี้
        </button>
      </div>
    );
  }
  return (
    <>
      <p className={s.nowLabel}>{team.focus ? ["ทำสิ่งนี้ก่อน", team.focus.when].filter(Boolean).join(" · ") : STOPS_COPY.first}</p>
      <h2>{focusOf(team)}</h2>
      <button type="button" className={s.nowSwap} onClick={edit}>
        ทีมอยากทำอย่างอื่นก่อน
      </button>
    </>
  );
}

/** Stop by stop: what was recorded, then the mentor's and the team's own words. No points, no prizes. */
function Progress({ team }: { team: LoopTeam }) {
  if (team.sends.length === 0) return <p className={s.soft}>ส่งงานครั้งแรกแล้วจะเห็นตรงนี้</p>;
  return (
    <ol className={s.progress}>
      {[...team.sends].reverse().map((send) => {
        const note = team.notes.find((item) => item.stop === send.stop && item.at > send.at);
        const record = stopRecord(team, send.stop);
        return (
          <li key={send.at}>
            <Link href={LOOP_ROUTES.stop(send.stop)}>{`สถานี ${send.stop} · ${STOPS[send.stop - 1].question}`}</Link>
            <p className={s.record} data-state={record.state}>
              <i aria-hidden="true" />
              {record.words}
            </p>
            {/* One day per stop, so it goes with the last work sent for it. */}
            {dayLine(team, send.stop) && !team.sends.some((item) => item.stop === send.stop && item.at > send.at) && <p>{dayLine(team, send.stop)}</p>}
            {/* The latest note is in full above. */}
            {note && note !== lastNote(team) && (
              <p>
                <b>พี่เห็น</b> {note.saw}
              </p>
            )}
            {send.changed && (
              <p>
                <b>ทีมเขียน</b> {send.changed}
              </p>
            )}
            {send.happened && (
              <p>
                <b>คนที่ลอง</b> {send.happened}
              </p>
            )}
            {send.plan && (
              <p>
                <b>จะลอง</b> {send.plan}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
