"use client";

import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { type LoopTeam, mentorQueue, placesToCheck, slotLabel, unanswered } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { clockOf, SAMPLE_MENTOR } from "@/lib/shift-high/loopSample";
import { isLate } from "@/lib/shift-high/pings";

import { Fold } from "./Fold";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";

/** DRAFT */
function why(team: LoopTeam): string {
  if (team.mentors.length === 0) return team.stuck ? "ติดอยู่ ยังไม่มีพี่ดูแล" : "ยังไม่มีพี่ดูแล";
  if (team.stuck) return "ติดอยู่ ขอให้พี่ช่วย";
  if (team.talk) return `คุย${slotLabel(team.talk)}`;
  if (isLate(team, clockOf(team))) return "รอมาเกิน 1 วันแล้ว";
  return unanswered(team)?.status === "waiting" ? "รอพี่บอกว่าผ่านไหม" : "ส่งงานแล้ว ยังไม่ได้นัด";
}

/** Mine, nobody's, or waiting so long that it is everybody's. */
const isForMe = (team: LoopTeam) => team.mentors.length === 0 || team.mentors.includes(SAMPLE_MENTOR) || isLate(team, clockOf(team));

/**
 * The mentor side's first screen: who to open next, and why. Other mentors' teams are folded. A place to
 * check comes last, but it holds up a visit.
 */
export function MentorQueue() {
  const { teams } = useLoop();
  const waiting = mentorQueue(teams);
  const queue = waiting.filter(isForMe);
  const others = waiting.filter((team) => !isForMe(team));
  const places = placesToCheck(teams);
  return (
    <div className={s.form}>
      <h1 className={m.title}>{queue.length > 0 ? `${queue.length} ทีมรอพี่` : "ไม่มีทีมรอแล้ว"}</h1>
      <Teams teams={queue} />
      {others.length > 0 && (
        <Fold label="ทีมของพี่คนอื่น" hint={`รออยู่ ${others.length} ทีม`}>
          <Teams teams={others} />
        </Fold>
      )}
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

function Teams({ teams }: { teams: LoopTeam[] }) {
  return (
    <ul className={s.queue}>
      {teams.map((team) => (
        <Row key={team.id} href={LOOP_ROUTES.brief(team.id)} team={team} name={team.name} line={why(team)} urgent={team.stuck} />
      ))}
    </ul>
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
