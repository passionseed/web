"use client";

import { Users } from "lucide-react";
import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { wayOf } from "@/components/shift/high/stops/StopSteps";
import { REACTION_COPY } from "@/lib/content/shift-high/blocks";
import { ONE_STUDENT } from "@/lib/content/shift-high/safety";
import { STOP_GUIDES, TALK_GUIDE } from "@/lib/content/shift-high/stop-guide";
import { STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { dayLine, type Done, lastNote, lastSend, lookAfter, type LoopTeam, type Note, provenStops, type Send, slotLabel, stepBack, stopRecord, waitingFor } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { SAMPLE_MENTOR } from "@/lib/shift-high/loopSample";

import { SentBoard } from "./BoardPieces";
import { Fold } from "./Fold";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { BlockList } from "./mentor/BlockList";
import c from "./mentor/mentor.module.css";
import { StopChecks } from "./mentor/StopChecks";
import { WhoFor } from "./mentor/WhoFor";
import { type NoteLine, NoteView } from "./NoteView";

const DONE: Record<Done, string> = { yes: "ทำแล้ว", partly: "ทำได้บางส่วน", no: "ยังไม่ได้ทำ" };

/**
 * For a mentor who has never met the team, a minute before the talk: what it wants, what happened, two
 * questions to ask. All else is folded, each row with its latest fact, so little needs opening. DRAFT
 */
export function TeamBrief({ id }: { id: string }) {
  const { teams } = useLoop();
  const team = teams.find((item) => item.id === id);
  if (!team) return <Back href={LOOP_ROUTES.queue}>ทีมที่รอพี่</Back>;
  const send = lastSend(team);
  // The mentor judges the work that was sent, which may be one stop behind where the team is now.
  const stop = send?.stop ?? team.stop;
  const want = wantOf(team, send);
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.queue}>ทีมที่รอพี่</Back>
      <header className={s.stopHead}>
        <PlanetIcon station={stop} size={76} />
        <div>
          <p className={s.soft}>{`สถานี ${stop}`}</p>
          <h1 className={m.title}>{team.name}</h1>
        </div>
      </header>
      <p className={s.goal}>{team.goal}</p>
      {team.mentors.length === 0 && <NobodyYet id={team.id} />}
      {want && (
        <p className={c.want}>
          <small>ทีมอยากให้ช่วย</small>
          {want}
        </p>
      )}
      {send && <Happened team={team} send={send} />}
      {send && (
        <section className={c.ask}>
          <h2>ลองถาม</h2>
          {STOP_GUIDES[stop].guide.map(({ ask }) => (
            <p key={ask}>{ask}</p>
          ))}
        </section>
      )}

      <Link className={s.main} href={LOOP_ROUTES.note(team.id)}>
        คุยแล้ว เขียนโน้ต
      </Link>
      <OneStudent />
      <More team={team} send={send} stop={stop} />
    </div>
  );
}

/** Every team needs at least one mentor, so a team without one asks first. DRAFT */
function NobodyYet({ id }: { id: string }) {
  const { update } = useLoop();
  return (
    <div className={c.nobody}>
      <p className={s.wait}>ยังไม่มีพี่ดูแลทีมนี้</p>
      <button type="button" className={s.quiet} onClick={() => update(id, (team) => lookAfter(team, SAMPLE_MENTOR))}>
        ฉันดูแลทีมนี้เอง
      </button>
    </div>
  );
}

/** Who hears when the team needs something. Anyone may join; the last one cannot leave. DRAFT */
function Mentors({ team }: { team: LoopTeam }) {
  const { update } = useLoop();
  const mine = team.mentors.includes(SAMPLE_MENTOR);
  if (mine && team.mentors.length === 1) return <p>ทีมต้องมีพี่อย่างน้อย 1 คน ถ้าจะส่งต่อ ให้พี่อีกคนเข้ามาก่อน</p>;
  const change = mine ? stepBack : lookAfter;
  return (
    <button type="button" className={s.quiet} onClick={() => update(team.id, (old) => change(old, SAMPLE_MENTOR))}>
      {mine ? "ให้พี่คนอื่นดูแลต่อ" : "ช่วยดูแลทีมนี้ด้วย"}
    </button>
  );
}

/** What the team asked for. Null: nothing in particular, and then the page says nothing. */
function wantOf(team: LoopTeam, send: Send | undefined): string | null {
  if (team.stuck) return "ติดอยู่ ถามก่อนว่าติดตรงไหน";
  return send?.help ?? (send?.status === "waiting" ? "ดูว่าผ่านสถานีสุดท้ายไหม" : null);
}

/** The one line that says the most: what people did, or what the team will try, or what changed its mind. */
function newsOf(send: Send): { label: string; words: string | null } {
  if (send.happened) return { label: `คนลองแล้ว: ${REACTION_COPY[send.reaction]}`, words: send.happened };
  if (send.plan) return { label: "ยังไม่มีใครลอง จะลองแบบนี้", words: send.plan };
  return { label: "เดาว่าอะไร แล้วเห็นอะไร", words: send.changed };
}

/** What happened, in the team's own words and its own pieces. */
function Happened({ team, send }: { team: LoopTeam; send: Send }) {
  const { label, words } = newsOf(send);
  return (
    <section className={c.happened}>
      <p className={s.soft}>{label}</p>
      <p>{words}</p>
      {send.board.length > 0 ? (
        <SentBoard items={send.board} />
      ) : (
        <ul className={s.list}>
          {send.work.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {team.product && (
        <Link className={s.link} href={team.product.href}>
          เปิดผลงานของทีม
        </Link>
      )}
    </section>
  );
}

/** Never one adult alone with one student. In view on every brief, the full rule one tap away. */
function OneStudent() {
  return (
    <details className={c.alone}>
      <summary>
        <Users aria-hidden="true" />
        {ONE_STUDENT.glance}
      </summary>
      <ul className={s.list}>
        {ONE_STUDENT.mentor.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </details>
  );
}

function More({ team, send, stop }: { team: LoopTeam; send?: Send; stop: number }) {
  const note = lastNote(team);
  const way = wayOf(STOPS[stop - 1], team.way);
  const waiting = waitingFor(team);
  const days = provenStops(team).reverse();
  return (
    <div className={s.folds}>
      {note && (
        <Fold label="ครั้งก่อน" hint={send?.lastThing ? `${DONE[send.lastThing.done]}: ${send.lastThing.text}` : note.oneThing}>
          <LastTime team={team} send={send} note={note} />
        </Fold>
      )}
      {send && (
        <Fold label="ทำให้ใคร" hint={send.forWho}>
          <WhoFor team={team} />
        </Fold>
      )}
      <Fold label="ถึงไหนแล้ว" hint={waiting ? `ยังไม่ได้บอกว่า${waiting}` : send && stopRecord(team, send.stop).words}>
        <p>{team.place ? `พาร์ตเนอร์: ${team.place.name}` : "ยังไม่มีพาร์ตเนอร์ ไปต่อได้ตามปกติ"}</p>
        {team.place && !team.place.checked && <p className={s.wait}>{STOPS_COPY.partner.locked.title}</p>}
        {way && <p>{`เริ่มจาก${way.label}`}</p>}
        <ul className={s.list}>
          {days.map((n) => (
            <li key={n}>{dayLine(team, n)}</li>
          ))}
        </ul>
      </Fold>
      {send && (
        <Fold label="รู้มาจากไหน">
          <BlockList team={team} />
        </Fold>
      )}
      <Fold label="แบบไหนถึงผ่าน">
        <StopChecks stop={stop} />
      </Fold>
      {team.mentors.length > 0 && (
        <Fold label="พี่ที่ดูแล" hint={team.mentors.join(" และ ")}>
          <Mentors team={team} />
        </Fold>
      )}
      <Fold label="วิธีคุย" hint={[team.talk ? slotLabel(team.talk) : "ยังไม่ได้นัด", team.people.join(" ")].join(" · ")}>
        <ul className={s.list}>
          {TALK_GUIDE.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Fold>
    </div>
  );
}

/** The last talk: what was asked, what the team answered, and the note itself. */
function LastTime({ team, send, note }: { team: LoopTeam; send?: Send; note: Note }) {
  const answered = send !== undefined && send.at > note.at;
  const older = team.notes.slice(0, -1).reverse();
  // Lines the page already shows with the team's answer to them.
  const hide: NoteLine[] = [];
  if (answered) hide.push("question");
  if (answered && send.lastThing) hide.push("oneThing", "when");
  return (
    <>
      {answered && (
        <>
          <p className={s.soft}>{`พี่ถามไว้: ${note.question}`}</p>
          <p className={s.strong}>{send.answer ?? "ทีมยังไม่ได้ตอบ"}</p>
        </>
      )}
      <NoteView note={note} foundation={team.foundation} hide={hide} />
      {older.length > 0 && (
        <details className={s.more}>
          <summary>{`โน้ตก่อนหน้านี้ ${older.length}`}</summary>
          {older.map((item) => (
            <NoteView key={item.at} note={item} foundation={team.foundation} />
          ))}
        </details>
      )}
    </>
  );
}
