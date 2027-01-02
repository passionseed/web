"use client";

import Link from "next/link";

import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import m from "@/components/shift/high/map/map.module.css";
import { finished, loopNumber, openLoop } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import { BeforeEntry, LoopLines, PlanetRow, Replies } from "./LoopEntry";
import v from "./voyage.module.css";
import { useVoyage } from "./VoyageProvider";

/** Every loop so far, the first one first: on a bad day a team can see how far it has come. */
export function VoyageLog() {
  const { mine: team } = useVoyage();
  const loops = finished(team);
  const open = openLoop(team);
  return (
    <div className={s.form}>
      <Back href={VOYAGE_ROUTES.sky}>ท้องฟ้าของทีม</Back>
      <h1 className={m.title}>บันทึกการเดินทาง</h1>
      {loops.length === 0 && !team.before && <p className={s.goal}>บินครบรอบแรกเมื่อไหร่ เรื่องแรกจะอยู่ตรงนี้</p>}
      <ol className={v.log}>
        {team.before && (
          <li>
            <BeforeEntry before={team.before} />
          </li>
        )}
        {loops.map((loop, i) => (
          <li key={i}>
            <header>
              <h2>{`รอบที่ ${i + 1}`}</h2>
              <PlanetRow planets={loop.planets} />
            </header>
            <p className={s.goal}>{loop.question}</p>
            <p className={s.soft}>{`กัปตัน ${loop.captains.join(" และ ")}`}</p>
            <LoopLines loop={loop} />
            <Replies loop={loop} />
          </li>
        ))}
        {open && (
          <li data-open="true">
            <h2>{`รอบที่ ${loopNumber(team)} กำลังบิน`}</h2>
            <Link className={s.link} href={VOYAGE_ROUTES.loop}>
              {open.question}
            </Link>
          </li>
        )}
      </ol>
    </div>
  );
}
