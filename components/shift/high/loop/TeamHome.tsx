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
import { focusOf, hasNewWork, lastNote, lastSend, LAST_STOP, LINE_MAX, type LoopTeam, nextStep, provenStops, repairOf, slotLabel, workStop } from "@/lib/shift-high/loop";
import { rocketColors } from "@/lib/shift-high/rocket";
import { cleanLine } from "@/lib/shift-high/teams";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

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
          <PartnerTrail stop={team.stop} place={team.place} proven={provenStops(team)} />
          <RiskiestBlock team={team} />
        </div>
      </div>

      <div className={s.flight}>
        <Flight station={team.stop}>
          <Rocket className={t.rocket} design={rocketColors(1234567)} idPrefix="loop-rocket" />
        </Flight>
        <Route team={team} />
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
          <section className={t.section}>
            <h2 className={t.h}>ทีมมาไกลแค่ไหนแล้ว</h2>
            <Progress team={team} />
          </section>
          <section className={t.section}>
            <h2 className={t.h}>{STOPS_COPY.habit.label}</h2>
            <p className={s.strong}>{STOPS_COPY.habit.title}</p>
            <ol className={s.list}>
              {STOPS_COPY.habit.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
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
        <p className={s.nowWhere}>ผ่านครบ {LAST_STOP} สถานีแล้ว</p>
        <h2>เอาไปเล่าให้คนจริงฟังต่อได้เลย</h2>
      </section>
    );
  }
  // Fixing an earlier block: say so and why, or the task looks like it belongs to the stop the ship is at.
  const sentRepair = team.focus !== null && lastSend(team)?.lastThing?.text === team.focus.text;
  const wentBack = repairOf(team);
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
      {step === "send" && (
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
  if (verdict?.kind === "questioned" && verdict.why) return `เพราะ ${verdict.why}`;
  const note = team.focus?.by === "note" ? lastNote(team) : undefined;
  return note ? `พี่ยังไม่เห็น: ${note.unseen}` : "เพราะเรื่องนี้ทีมยังเดาอยู่";
}

function afterSend(team: LoopTeam): string {
  const send = lastSend(team);
  if (send?.status === "waiting") return "สถานีสุดท้ายต้องให้พี่ดูก่อนถึงจะผ่าน";
  if (send && !send.block && send.stop === team.stop) return `ยานรออยู่สถานี ${team.stop} จนกว่าจะมีคนได้ลองใช้จริง`;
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
          <textarea value={text} maxLength={LINE_MAX} rows={3} onChange={(e) => setText(e.target.value)} />
        </label>
        <button type="button" className={s.nowLink} onClick={save}>
          ใช้อันนี้
        </button>
      </div>
    );
  }
  return (
    <>
      <p className={s.nowLabel}>{team.focus?.when ? `ทำสิ่งนี้ก่อน · ${team.focus.when}` : "ทำสิ่งนี้ก่อน"}</p>
      <h2>{focusOf(team)}</h2>
      <button type="button" className={s.nowSwap} onClick={edit}>
        ทีมอยากทำอย่างอื่นก่อน
      </button>
    </>
  );
}

function Route({ team }: { team: LoopTeam }) {
  const at = (n: number) => {
    if (team.finished || n < team.stop) return "passed";
    return n === team.stop ? "here" : "next";
  };
  return (
    <div className={t.route} role="img" aria-label={`สถานี ${team.stop} จาก ${LAST_STOP}`}>
      {STOPS.map((stop) => (
        <span key={stop.n} className={t.stop} data-at={at(stop.n)} />
      ))}
    </div>
  );
}

/** What mentors saw, stop by stop, in their words; then what changed the team's mind. No points, no prizes. */
function Progress({ team }: { team: LoopTeam }) {
  if (team.sends.length === 0) return <p className={s.soft}>ส่งงานครั้งแรกแล้วจะเห็นตรงนี้</p>;
  return (
    <ol className={s.progress}>
      {[...team.sends].reverse().map((send) => {
        const note = team.notes.find((item) => item.stop === send.stop && item.at > send.at);
        return (
          <li key={send.at}>
            <Link href={LOOP_ROUTES.stop(send.stop)}>{`สถานี ${send.stop} · ${STOPS[send.stop - 1].question}`}</Link>
            {note && (
              <p>
                <b>พี่เห็น</b> {note.saw}
              </p>
            )}
            {send.changed && (
              <p>
                <b>เปลี่ยนใจ</b> {send.changed}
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
