"use client";

import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { type LoopTeam, mentorQueue, slotLabel, unanswered } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { weakestOf } from "./mentor/weakest";

function why(team: LoopTeam): string {
  if (team.stuck) return "อยู่ในหลุมดำ ขอให้พี่เข้าไปช่วย";
  if (team.talk) return `คุย ${slotLabel(team.talk)}`;
  return unanswered(team)?.status === "waiting" ? "รอพี่ดูเพื่อผ่านสถานีสุดท้าย" : "ส่งงานแล้ว ยังไม่ได้จองคุย";
}

/** The mentor side: which team to open next, and why. */
export function MentorQueue() {
  const { teams } = useLoop();
  const queue = mentorQueue(teams);
  return (
    <div className={s.form}>
      <h1 className={m.title}>ทีมที่รอพี่</h1>
      <p className={s.goal}>เปิดอ่าน 3 นาทีก่อนคุย ไม่ต้องรู้จักทีมมาก่อน</p>
      <ul className={s.queue}>
        {queue.map((team) => {
          const help = unanswered(team)?.help;
          return (
            <li key={team.id}>
              <Link href={LOOP_ROUTES.brief(team.id)}>
                <b>{team.name}</b>
                <span data-stuck={team.stuck ? "true" : undefined}>{why(team)}</span>
                <span className={s.soft}>{`สถานี ${team.stop} จาก 7`}</span>
                {/* DRAFT */}
                <span className={s.soft}>{`ฐานที่เสี่ยงสุด: ${weakestOf(team).block.name}`}</span>
                {help && <p>{`ขอให้ช่วย: ${help}`}</p>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
