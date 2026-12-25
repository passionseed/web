"use client";

import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { lessonHref, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { focusOf, workStop } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { StopHelp } from "./StopHelp";

/** One stop for a team: what to do now and the way to the board, then how, then help for when it is stuck. */
export function StopLesson({ n }: { n: number }) {
  const { mine: team } = useLoop();
  const stop = STOPS[n - 1];
  const { lesson, activity } = STOP_GUIDES[n];
  const lessons = stop.lessons ?? (lesson ? [lesson] : []);
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <p className={s.soft}>{`สถานี ${n} จาก ${STOPS.length}`}</p>
      <h1 className={m.title}>{stop.question}</h1>
      <p className={s.doNow}>{n === workStop(team) ? focusOf(team) : stop.seed.now}</p>
      <Link className={s.main} href={LOOP_ROUTES.board(n)}>
        เปิดบอร์ดของทีม
      </Link>
      <p className={s.under}>{STOPS_COPY.board.forms}</p>

      <section className={s.step}>
        <h2>ผ่านสถานีนี้เมื่อ</h2>
        <ul className={s.list}>
          {stop.checks.map((check) => (
            <li key={check}>{check}</li>
          ))}
        </ul>
        {stop.honest && <p>{stop.honest}</p>}
      </section>

      {stop.care && (
        <section className={s.step}>
          <h2>ดูแลคนที่เราไปหา</h2>
          <ul className={s.list}>
            {stop.care.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      )}

      <section className={s.step}>
        <h2>{`ทำด้วยกัน ${activity.minutes} นาที`}</h2>
        <p className={s.strong}>{activity.title}</p>
        <ol className={s.list}>
          {activity.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      {stop.how && (
        <section className={s.step}>
          <h2>{stop.how.label}</h2>
          <ol className={s.list}>
            {stop.how.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      )}

      {lessons.length > 0 && (
        <section className={s.step}>
          <h2>บทเรียนสั้น</h2>
          {lesson && <p>{lesson.why}</p>}
          <ul className={s.links}>
            {lessons.map(({ id, label }) => (
              <li key={id}>
                <a className={s.link} href={lessonHref(id)} target="_blank" rel="noreferrer">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <StopHelp n={n} goal={team.goal} />
    </div>
  );
}
