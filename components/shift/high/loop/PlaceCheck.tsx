"use client";

import Link from "next/link";
import { useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { CHECKER, PLACE_CHECKS } from "@/lib/content/shift-high/safety";
import { checkPlace } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import w from "./send.module.css";

/**
 * One adult says a team may go somewhere. Nothing opens the place until every line is ticked. Only a
 * preview: the real one must check on the server who is asking, and keep who said yes and when. DRAFT
 */
export function PlaceCheck({ id }: { id: string }) {
  const { teams, update } = useLoop();
  const team = teams.find((item) => item.id === id);
  const [ticked, setTicked] = useState<readonly string[]>([]);
  if (!team?.place) return <Back href={LOOP_ROUTES.queue}>ทีมที่รอพี่</Back>;
  const { name, knownBy, checked } = team.place;

  if (checked) {
    return (
      <div className={s.form}>
        <h1 className={m.title}>{`${team.name} ไปได้แล้ว`}</h1>
        <p className={s.goal}>{name}</p>
        <Link className={s.main} href={LOOP_ROUTES.queue}>
          กลับไปดูทีมที่รอ
        </Link>
      </div>
    );
  }

  const toggle = (line: string) => setTicked((old) => (old.includes(line) ? old.filter((item) => item !== line) : [...old, line]));
  const ready = ticked.length === PLACE_CHECKS.length;
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.queue}>ทีมที่รอพี่</Back>
      <h1 className={m.title}>{name}</h1>
      <p className={s.goal}>{[`${team.name} อยากไป`, knownBy && `${knownBy}รู้จักที่นี่`].filter(Boolean).join(" · ")}</p>
      {PLACE_CHECKS.map((line) => (
        <label key={line} className={w.tick}>
          <input type="checkbox" checked={ticked.includes(line)} onChange={() => toggle(line)} />
          {line}
        </label>
      ))}
      <button type="button" className={s.main} disabled={!ready} onClick={() => update(id, checkPlace)}>
        {ready ? "ให้ทีมไปได้" : "ยังไม่ครบ ทีมยังไม่ไป"}
      </button>
      <p className={s.soft}>{`คนตรวจ: ${CHECKER}`}</p>
    </div>
  );
}
