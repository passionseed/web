"use client";

import Link from "next/link";

import { Fold } from "@/components/shift/high/loop/Fold";
import s from "@/components/shift/high/loop/loop.module.css";
import m from "@/components/shift/high/map/map.module.css";
import { OK_COPY } from "@/lib/content/shift-high/voyage";
import { dayName, finished, isQuiet, loopNumber, mentorList, openLoop, type Voyage, waitsForOk, waitsForReply } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import v from "./voyage.module.css";
import { useVoyage } from "./VoyageProvider";

/** DRAFT */
function why(team: Voyage): string {
  if (team.stuck) return "ทีมบอกว่าติดอยู่";
  const open = openLoop(team);
  if (open && waitsForOk(open)) return `${OK_COPY.ask}: ${open.role} · ${dayName(open.day)}`;
  if (isQuiet(team)) return `นัดไว้ ${dayName(open!.day)} แล้วเงียบไป`;
  if (waitsForReply(team)) return `จบรอบที่ ${finished(team).length} แล้ว ยังไม่มีพี่ตอบ`;
  return open ? `รอบที่ ${loopNumber(team)} · ${dayName(open.day)}` : "ยังไม่ได้เริ่มรอบแรก";
}

/** The mentor side's first screen. Nobody waits here to pass anything; only a first meeting with someone new needs a yes. */
export function MentorTeams() {
  const { teams } = useVoyage();
  const { waiting, flying } = mentorList(teams);
  return (
    <div className={s.form}>
      <h1 className={m.title}>{waiting.length > 0 ? `คุยกับ ${waiting.length} ทีมนี้ก่อน` : "ตอนนี้ไม่มีทีมรอพี่"}</h1>
      <Rows teams={waiting} />
      {flying.length > 0 && (
        <Fold label="กำลังทำอยู่ ไม่ได้รออะไร" hint={`${flying.length} ทีม`}>
          <Rows teams={flying} />
        </Fold>
      )}
    </div>
  );
}

function Rows({ teams }: { teams: Voyage[] }) {
  return (
    <ul className={s.queue}>
      {teams.map((team) => (
        <li key={team.id}>
          <Link href={VOYAGE_ROUTES.brief(team.id)}>
            <i className={v.loops} aria-label={`ทำครบ ${finished(team).length} รอบ`} role="img">
              {finished(team).length}
              <small>รอบ</small>
            </i>
            <span>
              <b>{team.name}</b>
              <span data-stuck={team.stuck ? "true" : undefined}>{why(team)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
