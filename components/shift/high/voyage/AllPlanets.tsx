"use client";

import Link from "next/link";

import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import m from "@/components/shift/high/map/map.module.css";
import { PLANETS } from "@/lib/content/shift-high/voyage";
import { openLoop, usedIn } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import { Planet } from "./Planet";
import { useVoyage } from "./VoyageProvider";

/** All seven in a plain list, near or far, open from day one. */
export function AllPlanets() {
  const { mine: team } = useVoyage();
  const flying = openLoop(team)?.planets ?? [];
  return (
    <div className={s.form}>
      <Back href={VOYAGE_ROUTES.sky}>ท้องฟ้าของทีม</Back>
      <h1 className={m.title}>ดาวทั้งหมด</h1>
      <ul className={s.queue}>
        {PLANETS.map(({ n, name }) => {
          const used = usedIn(team, n).length;
          const said = [flying.includes(n) && "อยู่ในรอบนี้", used > 0 ? `ใช้แล้ว ${used} รอบ` : "ยังไม่เคยใช้"].filter(Boolean).join(" · ");
          return (
            <li key={n}>
              <Link href={VOYAGE_ROUTES.planet(n)}>
                <Planet n={n} size={46} />
                <span>
                  <b>{name}</b>
                  <span>{said}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
