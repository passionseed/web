"use client";

import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { PartnerTrail } from "@/components/shift/high/stops/PartnerTrail";
import { STOPS } from "@/lib/content/shift-high/stops";
import { dayLine, lastNote, type LoopTeam, provenStops, stopRecord } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { NoteView } from "./NoteView";

/** What has happened so far, for when the team wants to look back: the last note, how near a partner is, and each stop's work. */
export function TeamStory() {
  const { mine: team } = useLoop();
  const note = lastNote(team);
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <h1 className={m.title}>เรื่องของเรา</h1>
      <p className={s.goal}>{team.goal}</p>
      {note && (
        <section className={s.step}>
          <h2>โน้ตจากพี่</h2>
          <NoteView note={note} foundation={team.foundation} hide={note.oneThing === team.focus?.text ? ["oneThing", "when"] : []} />
        </section>
      )}
      <section className={s.step}>
        <PartnerTrail stop={team.stop} place={team.place} proven={provenStops(team)} confirmed={team.confirmed} />
      </section>
      {team.sends.length > 0 && (
        <section className={s.step}>
          <h2>ที่ส่งไปแล้ว</h2>
          <Sent team={team} />
          <Link className={s.link} href={LOOP_ROUTES.foundation()}>
            เรื่องไหนที่เรายังเดาอยู่
          </Link>
        </section>
      )}
    </div>
  );
}

/** One row a stop, latest first: what was recorded, and the team's own words behind a tap. No points, no prizes. */
function Sent({ team }: { team: LoopTeam }) {
  const stops = [...new Set(team.sends.map((send) => send.stop))].sort((a, b) => b - a);
  return (
    <div>
      {stops.map((n) => {
        const sends = team.sends.filter((send) => send.stop === n).reverse();
        const record = stopRecord(team, n);
        const notes = team.notes.filter((note) => note.stop === n && note !== lastNote(team));
        return (
          <details key={n} className={s.fold}>
            <summary>
              <span>
                {STOPS[n - 1].go}
                <small className={s.record} data-state={record.state}>
                  <i aria-hidden="true" />
                  {record.words}
                </small>
              </span>
            </summary>
            <div className={s.progress}>
              {dayLine(team, n) && <p>{dayLine(team, n)}</p>}
              {sends.map((send) => (
                <div key={send.at}>
                  {send.changed && <p>{send.changed}</p>}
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
                </div>
              ))}
              {notes.map((note) => (
                <p key={note.at}>
                  <b>พี่เห็น</b> {note.saw}
                </p>
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}
