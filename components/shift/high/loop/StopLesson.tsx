"use client";

import Link from "next/link";

import m from "@/components/shift/high/map/map.module.css";
import { Asking, Ways } from "@/components/shift/high/stops/Meeting";
import { SafetyRules } from "@/components/shift/high/stops/SafetyRules";
import { FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { lessonHref, SAFETY_FIRST, STOPS, STOPS_COPY, VISIT_STOPS } from "@/lib/content/shift-high/stops";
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
  // The one thing agreed with a mentor goes before the stop's own first step.
  const own = team.focus !== null && n === workStop(team);
  // A visit waits until staff have checked the place.
  const locked = n === 2 && team.place !== null && !team.place.checked;
  // Any stop may be read early. The ship stays where it is, so the way on from here leads back to it.
  const ahead = n > team.stop;
  const lessons = stop.lessons ?? (lesson ? [lesson] : []);
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <p className={s.soft}>{`สถานี ${n} จาก ${STOPS.length}`}</p>
      {ahead && <p className={s.strong}>{`ดูล่วงหน้า ทีมยังอยู่สถานี ${team.stop}`}</p>}
      <h1 className={m.title}>{stop.question}</h1>
      <p className={s.doNow}>
        <small>{own ? "ทำสิ่งนี้ก่อน" : STOPS_COPY.first}</small>
        {own ? focusOf(team) : stop.seed.now}
      </p>
      {ahead ? (
        <Link className={s.main} href={LOOP_ROUTES.stop(team.stop)}>
          {`กลับไปสถานี ${team.stop}`}
        </Link>
      ) : (
        <>
          <Link className={s.main} href={LOOP_ROUTES.board(n)}>
            เปิดบอร์ดของทีม
          </Link>
          <p className={s.under}>{STOPS_COPY.board.forms}</p>
        </>
      )}

      {stop.care && (
        <details className={s.fold} open={SAFETY_FIRST.includes(n)}>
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

      {VISIT_STOPS.includes(n) && (
        <section className={s.step}>
          <h2>{STOPS_COPY.ways}</h2>
          <Ways />
        </section>
      )}

      <section className={s.step}>
        <h2>{locked ? STOPS_COPY.partner.locked.title : STOPS_COPY.say.label}</h2>
        {locked ? (
          <p>{STOPS_COPY.partner.locked.text}</p>
        ) : (
          <div className={s.quote}>
            <Asking stop={stop} />
          </div>
        )}
      </section>

      <section className={s.step}>
        <h2>{STOPS_COPY.next.label}</h2>
        <p>{stop.seed.next}</p>
        <p>{`${STOPS_COPY.next.asks}: ${stop.asks}`}</p>
      </section>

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

      {!ahead && <StopHelp n={n} hint={stop.stuck} goal={team.goal} />}
      {n === team.stop && n < STOPS.length && (
        <Link className={s.link} href={LOOP_ROUTES.stop(n + 1)}>
          {`ดูสถานี ${n + 1} ล่วงหน้า`}
        </Link>
      )}
    </div>
  );
}

/** What the stop asks of a team doing it for the first time. */
function OwnTask({ n }: { n: number }) {
  const { checks, honest } = STOPS[n - 1];
  return (
    <section className={s.step}>
      <h2>ผ่านสถานีนี้เมื่อ</h2>
      <ul className={s.list}>
        {checks.map((check) => (
          <li key={check}>{check}</li>
        ))}
      </ul>
      {honest && <p>{honest}</p>}
    </section>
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
