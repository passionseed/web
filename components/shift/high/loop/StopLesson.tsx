"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { Asking, Ways } from "@/components/shift/high/stops/Meeting";
import { SafetyRules } from "@/components/shift/high/stops/SafetyRules";
import { ChangeWay, PickWay, StopSteps, wayOf } from "@/components/shift/high/stops/StopSteps";
import type { Block } from "@/lib/content/shift-high/blocks";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { lessonHref, type Stop, STOPS, STOPS_COPY, VISIT_STOPS } from "@/lib/content/shift-high/stops";
import { focusOf, lastNote, type LoopTeam, ONE_THING_MAX, repairOf, workStop } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { cleanLine } from "@/lib/shift-high/teams";

import { LineBox } from "./LineBox";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { StopHelp } from "./StopHelp";

const LOCKED = STOPS_COPY.partner.locked;

/** One stop for a team: the one thing, three short steps, the way to the board. The rest is folded. */
export function StopLesson({ n }: { n: number }) {
  const { mine: team, update } = useLoop();
  const stop = STOPS[n - 1];
  const mineNow = n === workStop(team);
  const repair = mineNow ? repairOf(team) : null;
  // The one thing agreed with a mentor goes before the stop's own steps.
  const own = team.focus !== null && mineNow;
  // A visit waits until staff have checked the place.
  const locked = n === 2 && team.place !== null && !team.place.checked;
  // Any stop may be read early. The ship stays where it is, so the way on from here leads back to it.
  const ahead = n > team.stop;
  const way = wayOf(stop, team.way);
  // Picking who to start with is the one thing to do until it is done.
  const picking = mineNow && !repair && stop.ways !== undefined && !way;
  const setWay = (id: LoopTeam["way"]) => update(team.id, (old) => ({ ...old, way: id }));
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <header className={s.stopHead}>
        <PlanetIcon station={n} size={76} />
        <div>
          <p className={s.soft}>{ahead ? `ดูล่วงหน้า ทีมยังอยู่สถานี ${team.stop}` : `สถานี ${n}`}</p>
          <h1 className={m.title}>{own ? focusOf(team) : stop.go}</h1>
        </div>
      </header>

      {repair && <p className={s.strong}>{whyBack(team, repair)}</p>}
      {picking && stop.ways && <PickWay ways={stop.ways} onPick={setWay} />}
      {!repair && !picking && <StopSteps stop={stop} way={way} />}
      {!repair && way && mineNow && <ChangeWay onChange={() => setWay(undefined)} />}
      {locked && <p className={s.wait}>ทีมงานกำลังตรวจที่นี่ ยังไม่ไปนะ</p>}

      {ahead && (
        <Link className={s.main} href={LOOP_ROUTES.stop(team.stop)}>
          {`กลับไปสถานี ${team.stop}`}
        </Link>
      )}
      {!ahead && !picking && (
        <Link className={s.main} href={LOOP_ROUTES.board(n)}>
          เปิดบอร์ดของทีม
        </Link>
      )}
      {stop.care && <SafetyRules extra={stop.care} />}

      {!picking && (
        <div className={s.folds}>
          {locked ? (
            <Fold label={LOCKED.title}>
              <p>{LOCKED.text}</p>
            </Fold>
          ) : (
            <Fold label="พูดกับเขายังไง">
              <div className={s.quote}>
                <Asking stop={stop} say={way?.say} />
              </div>
            </Fold>
          )}
          {VISIT_STOPS.includes(n) && (
            <Fold label="ไปที่นั่นไม่ได้ทำไง">
              <Ways />
            </Fold>
          )}
          {stop.how && <How stop={stop} />}
          <Fold label="แบบไหนถึงผ่าน">
            <Passing stop={stop} />
          </Fold>
          {!ahead && (
            <Fold label="ติดอยู่ ช่วยหน่อย">
              <p>{`${STOPS_COPY.first}: ${stop.seed.now}`}</p>
              <Lessons stop={stop} />
              <StopHelp n={n} hint={stop.stuck} goal={team.goal} />
            </Fold>
          )}
          {mineNow && !team.finished && (
            <Fold label="อยากทำอย่างอื่นก่อน">
              <Swap key={focusOf(team)} team={team} />
            </Fold>
          )}
        </div>
      )}
    </div>
  );
}

function Fold({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className={s.fold}>
      <summary>{label}</summary>
      {children}
    </details>
  );
}

/** Why the team is sent back, in one line and in the mentor's own words where there are any. DRAFT */
function whyBack(team: LoopTeam, block: Block): string {
  const { verdict } = team.foundation[block.id];
  if (team.focus?.by === "team") return "ทีมเลือกกลับมาเช็กเรื่องนี้เอง";
  if (verdict?.kind === "questioned" && verdict.why) return `เพราะ ${verdict.why}`;
  return `พี่ยังไม่เห็น: ${lastNote(team)?.unseen}`;
}

/** The team may put its own one thing first. That ends an agreed repair. */
function Swap({ team }: { team: LoopTeam }) {
  const { update } = useLoop();
  const [text, setText] = useState("");
  const save = () => {
    const line = cleanLine(text, ONE_THING_MAX);
    if (line) update(team.id, (old) => ({ ...old, focus: { text: line, when: null, by: "team", block: null } }));
  };
  return (
    <>
      <label>
        ทำอะไรก่อน 1 อย่าง
        <LineBox value={text} max={ONE_THING_MAX} rows={2} onChange={(e) => setText(e.target.value)} />
      </label>
      <button type="button" className={s.quiet} onClick={save}>
        ใช้อันนี้
      </button>
    </>
  );
}

/** The two checks in full, and what the mentor will ask. */
function Passing({ stop }: { stop: Stop }) {
  return (
    <>
      <ul className={s.list}>
        {stop.checks.map((check) => (
          <li key={check}>{check}</li>
        ))}
      </ul>
      {stop.honest && <p>{stop.honest}</p>}
      <p className={s.under}>{`${STOPS_COPY.next.asks}: ${stop.asks}`}</p>
      <p className={s.under}>{stop.seed.next}</p>
    </>
  );
}

function How({ stop }: { stop: Stop }) {
  if (!stop.how) return null;
  const { label, steps, more } = stop.how;
  return (
    <Fold label={label}>
      <Steps lines={steps} />
      {more && (
        <Fold label={more.label}>
          <Steps lines={more.steps} />
        </Fold>
      )}
    </Fold>
  );
}

const Steps = ({ lines }: { lines: readonly string[] }) => (
  <ol className={s.list}>
    {lines.map((line) => (
      <li key={line}>{line}</li>
    ))}
  </ol>
);

/** The short lessons for this stop: its own list, or the one the guide names. */
function Lessons({ stop }: { stop: Stop }) {
  const { lesson } = STOP_GUIDES[stop.n];
  const lessons = stop.lessons ?? (lesson ? [lesson] : []);
  if (lessons.length === 0) return null;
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
