"use client";

import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { type LoopTeam, mentorQueue, placesToCheck, slotLabel, unanswered } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";

/** DRAFT */
function why(team: LoopTeam): string {
  if (team.stuck) return "ติดอยู่ ขอให้พี่ช่วย";
  if (team.talk) return `คุย${slotLabel(team.talk)}`;
  return unanswered(team)?.status === "waiting" ? "รอพี่บอกว่าผ่านไหม" : "ส่งงานแล้ว ยังไม่ได้นัด";
}

/** The mentor side's first screen: who to open next, and why. A place to check comes last, but it holds up a visit. */
export function MentorQueue() {
  const { teams } = useLoop();
  const queue = mentorQueue(teams);
  const places = placesToCheck(teams);
  return (
    <div className={s.form}>
      <h1 className={m.title}>{queue.length > 0 ? `${queue.length} ทีมรอพี่` : "ไม่มีทีมรอแล้ว"}</h1>
      <ul className={s.queue}>
        {queue.map((team) => (
          <Row key={team.id} href={LOOP_ROUTES.brief(team.id)} team={team} name={team.name} line={why(team)} urgent={team.stuck} />
        ))}
      </ul>
      {places.length > 0 && (
        <section className={s.places}>
          <h2>{`${places.length} ที่รอตรวจ`}</h2>
          <ul className={s.queue}>
            {places.map((team) => (
              <Row key={team.id} href={LOOP_ROUTES.place(team.id)} team={team} name={team.place.name} line={`${team.name} อยากไป`} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

type RowProps = { href: string; team: LoopTeam; name: string; line: string; urgent?: boolean };

function Row({ href, team, name, line, urgent }: RowProps) {
  return (
    <li>
      <Link href={href}>
        <PlanetIcon station={team.stop} size={48} />
        <span>
          <b>{name}</b>
          <span data-stuck={urgent ? "true" : undefined}>{line}</span>
        </span>
      </Link>
    </li>
  );
}
