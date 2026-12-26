"use client";

import Link from "next/link";
import { useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { REACTION_COPY } from "@/lib/content/shift-high/blocks";
import { wayOf } from "@/components/shift/high/stops/StopSteps";
import { ONE_STUDENT } from "@/lib/content/shift-high/safety";
import { PLAN_ASK, TALK_GUIDE } from "@/lib/content/shift-high/stop-guide";
import { PARTNER_STEPS, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { dayLabel, dayLine, type Done, FIRST_TRY, lastNote, lastSend, LAST_STOP, type LoopTeam, type Note, type Send, slotLabel, stopRecord, waitingFor } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import { SentBoard } from "./BoardPieces";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { BlockList } from "./mentor/BlockList";
import c from "./mentor/mentor.module.css";
import { StopChecks } from "./mentor/StopChecks";
import { WhoFor } from "./mentor/WhoFor";
import { NoteForm } from "./NoteForm";
import { type NoteLine, NoteView } from "./NoteView";
import shot from "./product.module.css";
import { ProductShot } from "./ProductShot";

const DONE: Record<Done, string> = { yes: "ทำแล้ว", partly: "ทำได้บางส่วน", no: "ยังไม่ได้ทำ" };

/** One page for a mentor who has never met the team: what it asks for, what happened and the evidence, and only then where the page would look. */
export function TeamBrief({ id }: { id: string }) {
  const { teams, switchTeam } = useLoop();
  const team = teams.find((item) => item.id === id);
  const [saved, setSaved] = useState(false);
  if (!team) return <Back href={LOOP_ROUTES.queue}>ทีมที่รอพี่</Back>;
  const send = lastSend(team);
  // The mentor judges the work that was sent, which may be one stop behind where the team is now.
  const stop = send?.stop ?? team.stop;
  const older = team.notes.slice(0, -1).reverse();
  const note = lastNote(team);

  // From here the student side shows this team, so the mentor can read the note as it does.
  const finish = () => {
    switchTeam(team.id);
    setSaved(true);
  };

  if (saved) {
    return (
      <div className={s.form}>
        <h1 className={m.title}>ส่งโน้ตถึงทีมแล้ว</h1>
        <p className={s.goal}>ทั้งทีมอ่านได้เลย พี่คนต่อไปจะเริ่มจากโน้ตนี้</p>
        {note && <NoteView note={note} foundation={team.foundation} />}
        <Link className={s.main} href={LOOP_ROUTES.queue}>
          ไปทีมต่อไป
        </Link>
        <Link className={s.link} href={LOOP_ROUTES.team}>
          {`ดูหน้าที่${team.name}เห็น`}
        </Link>
      </div>
    );
  }

  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.queue}>ทีมที่รอพี่</Back>
      <h1 className={m.title}>{team.name}</h1>
      <p className={s.goal}>{team.goal}</p>
      <Summary team={team} send={send} />
      <Work team={team} send={send} />
      <WhoFor team={team} />
      <BlockList team={team} />
      <StopChecks stop={stop} />

      <section className={s.step}>
        <h2>โน้ตจากพี่คนก่อน</h2>
        {note ? <NoteView note={note} foundation={team.foundation} hide={shownAbove(note, send)} /> : <p>ยังไม่มีใครคุยกับทีมนี้ พี่เป็นคนแรก</p>}
        {older.length > 0 && (
          <details className={s.more}>
            <summary>{`โน้ตก่อนหน้านี้ ${older.length}`}</summary>
            {older.map((item) => (
              <NoteView key={item.at} note={item} foundation={team.foundation} />
            ))}
          </details>
        )}
      </section>

      {/* Before the form: it is read before the talk, the form after it. DRAFT */}
      <section className={s.step}>
        <h2>วิธีคุยกับทีม</h2>
        <ul className={s.list}>
          {TALK_GUIDE.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <details className={c.write}>
        <summary>คุยเสร็จแล้ว เขียนโน้ตถึงทีม</summary>
        <NoteForm team={team} stop={stop} onSaved={finish} />
      </details>
    </div>
  );
}

function need(team: LoopTeam, send: Send | undefined): string {
  if (team.stuck) return "ทีมจอดในหลุมดำ ถามก่อนว่าติดตรงไหน";
  if (send?.help) return send.help;
  return send?.status === "waiting" ? "ให้พี่ดูว่าผ่านสถานีสุดท้ายไหม" : "ทีมไม่ได้ขออะไรเป็นพิเศษ";
}

/** Who works with the team, and how far they have come together. */
function partnerLine(team: LoopTeam): string {
  const { place } = team;
  if (!place) return "ยังไม่มี ไปต่อได้ตามปกติ";
  if (!place.checked) return `${place.name} · ${STOPS_COPY.partner.locked.title}`;
  const made = PARTNER_STEPS.flatMap((step) => dayLine(team, step.stop) ?? []);
  return [place.name, ...made].join(" · ");
}

/** What the team asked for, where it is and whether the last one thing was done. */
function Summary({ team, send }: { team: LoopTeam; send?: Send }) {
  const way = wayOf(STOPS[(send?.stop ?? team.stop) - 1], team.way);
  return (
    <dl className={c.summary}>
      <div>
        <dt>ทีมต้องการ</dt>
        <dd className={s.big}>{need(team, send)}</dd>
      </div>
      <div>
        <dt>ทีมอยู่ที่</dt>
        <dd>
          {`สถานี ${team.stop} จาก ${LAST_STOP} · ${STOPS[team.stop - 1].question}`}
          {send && send.stop !== team.stop && ` (งานที่ส่งเป็นของสถานี ${send.stop})`}
          {way && <small>{`เริ่มจาก${way.label}`}</small>}
          {waitingFor(team) && <small>{`ทีมยังไม่ได้บอกว่า${waitingFor(team)}`}</small>}
          {send && dayLine(team, send.stop) && <small>{dayLine(team, send.stop)}</small>}
        </dd>
      </div>
      <div>
        <dt>พาร์ตเนอร์</dt>
        <dd>{partnerLine(team)}</dd>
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
      {team.focus && team.focus.text !== send?.lastThing?.text && (
        <div>
          <dt>ตอนนี้กำลังทำ</dt>
          <dd>{[team.focus.text, team.focus.when].filter(Boolean).join(" · ")}</dd>
        </div>
      )}
      <div>
        <dt>คุยกัน</dt>
        <dd>{team.talk ? `${slotLabel(team.talk)} ห้องของทีมบน Discord` : "ยังไม่ได้จอง"} · {team.people.join(" ")}</dd>
        <dd className={c.rule}>{ONE_STUDENT.mentor[0]}</dd>
      </div>
    </dl>
  );
}

/** Lines of the last note the page already shows with the team's answer to them. */
function shownAbove(note: Note, send: Send | undefined): NoteLine[] {
  if (!send || send.at < note.at) return [];
  return send.lastThing ? ["question", "oneThing", "when"] : ["question"];
}

/** The question the team had been given when it sent this work. */
function askedBefore(team: LoopTeam, send: Send): string | undefined {
  return team.notes.filter((note) => note.at < send.at).at(-1)?.question;
}

/** What happened, in the team's own pieces: the product, how people took it, and the board part it sent. */
function Work({ team, send }: { team: LoopTeam; send?: Send }) {
  const asked = send && askedBefore(team, send);
  return (
    <section className={s.step}>
      <h2>ทีมทำอะไรมา แล้วเกิดอะไรขึ้น</h2>
      {team.product ? (
        <div className={shot.product}>
          <ProductShot product={team.product} />
          <Link className={s.link} href={team.product.href}>
            เปิดผลงานของทีม
          </Link>
        </div>
      ) : (
        <p>ยังไม่มีผลงานให้เปิดดู</p>
      )}
      {send && (
        <>
          {send.stop >= FIRST_TRY && <p className={c.reaction}>{send.happened ?? "ยังไม่มีใครลองตั้งแต่ครั้งก่อน"}</p>}
          {send.reaction !== "none" && <p className={s.soft}>{`ทีมเลือกว่าคนที่ลอง: ${REACTION_COPY[send.reaction]}`}</p>}
          <p className={s.record} data-state={stopRecord(team, send.stop).state}>
            <i aria-hidden="true" />
            {stopRecord(team, send.stop).words}
          </p>
          <p className={s.soft}>{`งานของสถานี ${send.stop} · ส่ง${dayLabel(send.at)}: ${send.work.join(" และ ")}`}</p>
          {send.board.length > 0 && <SentBoard items={send.board} />}
          {(send.plan ?? send.changed) && (
            <>
              <p className={s.soft}>{send.plan ? PLAN_ASK : STOPS_COPY.note.ask}</p>
              <p className={s.strong}>{send.plan ?? send.changed}</p>
            </>
          )}
        </>
      )}
      {send && asked && (
        <>
          <p className={s.soft}>{`พี่คนก่อนถามไว้: ${asked}`}</p>
          <p className={s.strong}>{send.answer ?? "ทีมยังไม่ได้ตอบ"}</p>
        </>
      )}
    </section>
  );
}
