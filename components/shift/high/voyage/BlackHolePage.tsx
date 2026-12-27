"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { LineBox } from "@/components/shift/high/loop/LineBox";
import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import m from "@/components/shift/high/map/map.module.css";
import { HOLE } from "@/lib/content/shift-high/voyage";
import { leaveHole, LINE_MAX, parkShip } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import v from "./voyage.module.css";
import { useVoyage } from "./VoyageProvider";

/** Stuck: one line in, one tiny loop out. The team leaves when it says so, not when a mentor does. */
export function BlackHolePage() {
  const { mine: team, update } = useVoyage();
  const router = useRouter();
  const [line, setLine] = useState("");
  const go = (change: typeof leaveHole) => {
    update(team.id, change);
    router.push(VOYAGE_ROUTES.sky);
  };

  if (team.stuck) {
    return (
      <div className={s.form}>
        <Back href={VOYAGE_ROUTES.sky}>ท้องฟ้าของทีม</Back>
        <h1 className={m.title}>{HOLE.normal}</h1>
        <p className={s.goal}>{HOLE.coming}</p>
        <p className={v.do}>
          <small>ทางออกที่เล็กที่สุด</small>
          {HOLE.out}
        </p>
        <button type="button" className={s.main} onClick={() => go(leaveHole)}>
          ออกจากหลุมดำ
        </button>
        <p className={s.soft}>{`ทีมเขียนไว้: ${team.stuck}`}</p>
      </div>
    );
  }
  return (
    <div className={s.form}>
      <Back href={VOYAGE_ROUTES.sky}>ท้องฟ้าของทีม</Back>
      <h1 className={m.title}>ติดตรงไหน</h1>
      <p className={s.goal}>{HOLE.normal}</p>
      <LineBox aria-label="ติดตรงไหน" rows={3} max={LINE_MAX} value={line} onChange={(e) => setLine(e.target.value)} />
      <button type="button" className={s.main} disabled={!line.trim()} onClick={() => go((old) => parkShip(old, line))}>
        บอกพี่
      </button>
    </div>
  );
}
