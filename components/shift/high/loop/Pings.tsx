"use client";

import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { plusMinutes, shortDay } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { clockOf } from "@/lib/shift-high/loopSample";
import { pingsFor } from "@/lib/shift-high/pings";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import c from "./mentor/mentor.module.css";

/** The mentors' room on Discord, as it would look with what the teams have done here. Sends nothing. DRAFT */
export function Pings() {
  const { teams } = useLoop();
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.queue}>ทีมที่รอพี่</Back>
      <h1 className={m.title}>แจ้งเตือนในห้องพี่</h1>
      <p className={s.soft}>ตัวอย่างข้อความบน Discord ยังไม่ส่งจริง</p>
      <ul className={c.pings}>
        {pingsFor(teams, clockOf).map(({ kind, team, to, text, button, href, at }) => (
          <li key={`${kind}${team.id}`}>
            <p className={s.soft}>{`${shortDay(at)} ${plusMinutes(at, 0).slice(11, 16)}`}</p>
            <p>
              {(to.length > 0 ? to : ["พี่ทุกคน"]).map((name) => (
                <mark key={name}>@{name}</mark>
              ))}
              {` ${text}`}
            </p>
            <Link href={href}>{button}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
