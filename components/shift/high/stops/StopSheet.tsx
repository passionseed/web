"use client";

import { useState } from "react";

import { SeedSays } from "@/components/shift/high/map/SeedSays";
import sky from "@/components/shift/high/map/sky.module.css";
import { Block, Checks } from "@/components/shift/high/map/SkySheet";
import { BONUS_STATIONS, GREEN_STOP, type Stop, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import type { Station } from "@/lib/content/shift-high/types";

import s from "./stops.module.css";
import { STATE_LABEL, stopState } from "./StopsScene";

export function StopHead({ stop, station }: { stop: Stop; station: number }) {
  return (
    <div className={sky.headMain}>
      <span className={sky.stationNo}>{stop.n}</span>
      <div>
        <h2 className={sky.sheetTitle}>{stop.question}</h2>
        <p className={sky.sheetMeta}>{`สถานี ${stop.n} จาก ${STOPS.length} · ${STATE_LABEL[stopState(stop.n, station)]}`}</p>
      </div>
    </div>
  );
}

/** The checks as boxes to tick. Kept while the sheet is open only: this page saves nothing. */
function Goal({ checks, passed, note }: { checks: readonly string[]; passed: boolean; note?: string }) {
  const [done, setDone] = useState(() => checks.map(() => passed));
  const toggle = (i: number) => setDone(done.map((on, k) => (k === i ? !on : on)));
  return (
    <Block kind="goal" label="ผ่านสถานีนี้เมื่อ" aside={<span className={sky.labelCount}>{`${done.filter(Boolean).length}/${checks.length}`}</span>}>
      <Checks items={[...checks]} done={done} toggle={toggle} />
      {note && <p className={s.honest}>{note}</p>}
    </Block>
  );
}

/** One stop: its two checks, what to look after, how we help, and the note that goes with the answer. */
export function StopBody({ stop, passed, green }: { stop: Stop; passed: boolean; green: boolean }) {
  return (
    <>
      <Goal checks={stop.checks} passed={passed} note={stop.honest} />
      <SeedSays station={stop} />
      {stop.care && (
        <Block kind="mentor" label="ดูแลคนที่เราไปหา">
          <ul className={s.care}>
            {stop.care.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Block>
      )}
      {stop.n === GREEN_STOP && (
        <Block kind="skills" label={STOPS_COPY.green.label}>
          <p className={s.green} data-on={green ? "true" : "false"}>
            <i aria-hidden="true" />
            {green ? STOPS_COPY.green.earned : "ยังไม่ได้"}
          </p>
          <p className={sky.brief}>{STOPS_COPY.green.how}</p>
        </Block>
      )}
      <Block kind="why" label={STOPS_COPY.note.label}>
        <p className={sky.ask}>“{STOPS_COPY.note.ask}”</p>
      </Block>
      <p className={s.origin}>
        {stop.from.length ? `สำหรับคนตรวจตัวอย่าง: มาจากสถานีเดิม ${stop.from.join(" + ")}` : "สำหรับคนตรวจตัวอย่าง: สถานีใหม่ ไม่มีในแผนที่เดิม"}
      </p>
    </>
  );
}

const isBonus = (n: number) => BONUS_STATIONS.includes(n);

export function ExtraHead({ station }: { station: Station }) {
  return (
    <div className={sky.headMain}>
      <div>
        <h2 className={sky.sheetTitle}>{isBonus(station.n) ? station.question : STOPS_COPY.habit.title}</h2>
        <p className={sky.sheetMeta}>{isBonus(station.n) ? STOPS_COPY.bonus.label : STOPS_COPY.habit.label}</p>
      </div>
    </div>
  );
}

/** A bonus shows the old station's own checks; the weekly loop has its own three steps. */
export function ExtraBody({ station }: { station: Station }) {
  const { habit, bonus } = STOPS_COPY;
  const extra = isBonus(station.n)
    ? { when: bonus.when, label: "สิ่งที่ทีมจะได้", lines: station.cleared, why: station.soWhat }
    : { when: habit.when, label: "วนแบบนี้ทุกสัปดาห์", lines: habit.steps, why: habit.why };
  return (
    <>
      <p className={sky.rule}>{extra.when}</p>
      <Block kind="goal" label={extra.label}>
        <ul className={s.care}>
          {extra.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Block>
      <Block kind="why" label="ทำไมต้องทำ">
        <p className={sky.brief}>{extra.why}</p>
      </Block>
      <p className={s.origin}>{`สำหรับคนตรวจตัวอย่าง: ${isBonus(station.n) ? "คือ" : "มาแทน"}สถานีเดิม ${station.n}`}</p>
    </>
  );
}
