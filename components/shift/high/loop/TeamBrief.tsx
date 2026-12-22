"use client";

import Link from "next/link";
import { useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { dayLabel, type Done, focusOf, lastNote, lastSend, LAST_STOP, type LoopTeam, openChecks, type Send, slotLabel } from "@/lib/shift-high/loop";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { NoteForm } from "./NoteForm";
import { NoteView } from "./NoteView";

const DONE: Record<Done, string> = { yes: "ทำแล้ว", partly: "ทำได้บางส่วน", no: "ยังไม่ได้ทำ" };

/** One page for a mentor who has never met the team: where it is and what it needs first, evidence after. */
export function TeamBrief({ id }: { id: string }) {
  const { teams } = useLoop();
  const team = teams.find((item) => item.id === id);
  const [saved, setSaved] = useState(false);
  if (!team) return <Back href="/shift-high/loop/mentor">ทีมที่รอพี่</Back>;
  const send = lastSend(team);
  // The mentor judges the work that was sent, which may be one stop behind where the team is now.
  const stop = send?.stop ?? team.stop;
  const older = team.notes.slice(0, -1).reverse();
  const note = lastNote(team);

  if (saved) {
    return (
      <div className={s.form}>
        <h1 className={m.title}>ส่งโน้ตถึงทีมแล้ว</h1>
        <p className={s.goal}>ทั้งทีมอ่านได้เลย พี่คนต่อไปจะเริ่มจากโน้ตนี้</p>
        {note && <NoteView note={note} />}
        <Link className={s.main} href="/shift-high/loop/mentor">
          ไปทีมต่อไป
        </Link>
        {team.id === "a" && (
          <Link className={s.link} href="/shift-high/loop">
            ดูหน้าที่น้องเห็น
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className={s.form}>
      <Back href="/shift-high/loop/mentor">ทีมที่รอพี่</Back>
      <h1 className={m.title}>{team.name}</h1>
      <p className={s.goal}>{team.goal}</p>
      <Summary team={team} send={send} />

      {send && <Work send={send} />}

      <section className={s.step}>
        <h2>{`ดู 2 ข้อของสถานี ${stop}: ${STOPS[stop - 1].question}`}</h2>
        {STOPS[stop - 1].checks.map((check, i) => {
          const guide = STOP_GUIDES[stop].guide[i];
          return (
            <div key={check} className={s.check}>
              <h3>{check}</h3>
              <dl>
                <div>
                  <dt>นับว่าผ่าน</dt>
                  <dd>{guide.seen}</dd>
                </div>
                <div>
                  <dt>ยังไม่ถึง</dt>
                  <dd>{guide.notYet}</dd>
                </div>
                <div>
                  <dt>ลองถาม</dt>
                  <dd>{guide.ask}</dd>
                </div>
              </dl>
            </div>
          );
        })}
      </section>

      <section className={s.step}>
        <h2>โน้ตจากพี่คนก่อน</h2>
        {note ? <NoteView note={note} /> : <p>ยังไม่มีใครคุยกับทีมนี้ พี่เป็นคนแรก</p>}
        {older.length > 0 && (
          <details className={s.more}>
            <summary>{`โน้ตก่อนหน้านี้ ${older.length}`}</summary>
            {older.map((item) => (
              <NoteView key={item.at} note={item} />
            ))}
          </details>
        )}
      </section>

      <NoteForm team={team} stop={stop} onSaved={() => setSaved(true)} />
    </div>
  );
}

function need(team: LoopTeam, send: Send | undefined): string {
  if (team.stuck) return "ทีมจอดในหลุมดำ ถามก่อนว่าติดตรงไหน";
  if (send?.help) return send.help;
  return send?.status === "waiting" ? "ให้พี่ดูว่าผ่านสถานีสุดท้ายไหม" : "ทีมไม่ได้ขออะไรเป็นพิเศษ";
}

/** The part that answers "where are they, and what do they need" without scrolling. */
function Summary({ team, send }: { team: LoopTeam; send?: Send }) {
  const missing = openChecks(team);
  return (
    <dl className={s.summary}>
      <div>
        <dt>ทีมต้องการ</dt>
        <dd className={s.big}>{need(team, send)}</dd>
      </div>
      <div>
        <dt>ทีมอยู่ที่</dt>
        <dd>
          {`สถานี ${team.stop} จาก ${LAST_STOP} · ${STOPS[team.stop - 1].question}`}
          {send && send.stop !== team.stop && ` (งานที่ส่งเป็นของสถานี ${send.stop})`}
        </dd>
      </div>
      <div>
        <dt>สิ่งที่ตกลงกันครั้งก่อน</dt>
        <dd>
          {send?.lastThing ? (
            <>
              <b>{DONE[send.lastThing.done]}</b> {send.lastThing.text}
            </>
          ) : (
            "ยังไม่มี"
          )}
        </dd>
      </div>
      <div>
        <dt>ตอนนี้กำลังทำ</dt>
        <dd>{focusOf(team)}</dd>
      </div>
      {missing.length > 0 && (
        <div>
          <dt>ยังขาดจากสถานีก่อน</dt>
          <dd>{missing.map((item) => item.check).join(" · ")}</dd>
        </div>
      )}
      <div>
        <dt>คุยกัน</dt>
        <dd>{team.talk ? `${slotLabel(team.talk)} ห้องของทีมบน Discord` : "ยังไม่ได้จอง"} · {team.people.join(" ")}</dd>
      </div>
    </dl>
  );
}

function Work({ send }: { send: Send }) {
  return (
    <section className={s.step}>
      <h2>งานล่าสุด</h2>
      <p className={s.soft}>{`สถานี ${send.stop} · ส่ง${dayLabel(send.at)}`}</p>
      <ul className={s.work}>
        {send.work.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <p className={s.soft}>{STOPS_COPY.note.ask}</p>
      <p className={s.strong}>{send.changed}</p>
    </section>
  );
}

