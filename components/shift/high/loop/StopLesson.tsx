"use client";

import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { SafetyRules } from "@/components/shift/high/stops/SafetyRules";
import { FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { lessonHref, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { focusOf, repairOf, toldAbout, workStop } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { StopHelp } from "./StopHelp";

/** One stop for a team: what to do now and the way to the board, then how, then help for when it is stuck. */
export function StopLesson({ n }: { n: number }) {
  const { mine: team } = useLoop();
  const stop = STOPS[n - 1];
  const { lesson } = STOP_GUIDES[n];
  const repair = n === workStop(team) ? repairOf(team) : null;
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

      {stop.care && (
        <details className={s.fold} open={n === 1}>
          <summary>ก่อนไปเจอใคร</summary>
          <SafetyRules extra={stop.care} />
        </details>
      )}

      {repair ? (
        <>
          {/* The stop's own numbers no longer count: only what was agreed does. DRAFT */}
          <section className={s.step}>
            <h2>รอบนี้นับอะไร</h2>
            <dl className={s.look}>
              <div>
                <dt>มีแล้ว</dt>
                <dd>{toldAbout(team, repair) ?? FOUNDATION_COPY.nothing}</dd>
              </div>
              <div>
                <dt>เพิ่มรอบนี้</dt>
                <dd>{focusOf(team)}</dd>
              </div>
            </dl>
            <p>ไม่ต้องเริ่มสถานีนี้ใหม่ ของที่ส่งไปแล้วยังนับอยู่</p>
          </section>
          <details className={s.fold}>
            <summary>ดูโจทย์เดิมของสถานีนี้</summary>
            <OwnTask n={n} />
          </details>
        </>
      ) : (
        <OwnTask n={n} />
      )}

      {stop.how && (
        <section className={s.step}>
          <h2>{stop.how.label}</h2>
          <ol className={s.list}>
            {stop.how.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {stop.how.more && (
            <details className={s.fold}>
              <summary>{stop.how.more.label}</summary>
              <ol className={s.list}>
                {stop.how.more.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <Lessons lessons={lessons} />
            </details>
          )}
        </section>
      )}

      {!stop.how?.more && lessons.length > 0 && (
        <section className={s.step}>
          <h2>บทเรียนสั้น</h2>
          {lesson && <p>{lesson.why}</p>}
          <Lessons lessons={lessons} />
        </section>
      )}

      <StopHelp n={n} goal={team.goal} />
    </div>
  );
}

/** What the stop asks of a team doing it for the first time. */
function OwnTask({ n }: { n: number }) {
  const { checks, honest } = STOPS[n - 1];
  const { activity } = STOP_GUIDES[n];
  return (
    <>
      <section className={s.step}>
        <h2>ผ่านสถานีนี้เมื่อ</h2>
        <ul className={s.list}>
          {checks.map((check) => (
            <li key={check}>{check}</li>
          ))}
        </ul>
        {honest && <p>{honest}</p>}
      </section>
      <section className={s.step}>
        <h2>{`ทำด้วยกัน ${activity.minutes} นาที`}</h2>
        <p className={s.strong}>{activity.title}</p>
        <ol className={s.list}>
          {activity.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
    </>
  );
}

function Lessons({ lessons }: { lessons: { id: string; label: string; name?: string }[] }) {
  return (
    <ul className={s.links}>
      {lessons.map(({ id, label, name }) => (
        <li key={id}>
          <a className={s.link} href={lessonHref(id)} target="_blank" rel="noreferrer">
            {label}
          </a>
          {name && <small>{name}</small>}
        </li>
      ))}
    </ul>
  );
}
