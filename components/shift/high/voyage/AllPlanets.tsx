"use client";

import Link from "next/link";

import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import { PLANETS } from "@/lib/content/shift-high/voyage";
import { EVERY_LOOP, skillAt } from "@/lib/content/shift-high/voyage-skills";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import w from "./map.module.css";
import { Planet } from "./Planet";
import { planetUse } from "./planetUse";
import { StarMap } from "./StarMap";
import { useVoyage } from "./VoyageProvider";

/** All seven, open from day one: on one map (Big, 27 Dec: "i want to view map with all stars too"), then in a plain list. */
export function AllPlanets() {
  const { mine: team } = useVoyage();
  return (
    <div className={s.form}>
      <Back href={VOYAGE_ROUTES.sky}>ท้องฟ้าของทีม</Back>
      <StarMap team={team} />
      <h2 className={w.listed}>ดูเป็นรายการ</h2>
      <ul className={s.queue}>
        {PLANETS.map(({ n, name }) => {
          const { ever, count } = planetUse(team, n);
          return (
            <li key={n}>
              <Link href={VOYAGE_ROUTES.planet(n)}>
                <Planet n={n} size={46} />
                <span>
                  <b>{name}</b>
                  <span>{count > 0 ? `${skillAt(n).name} · ${ever}` : skillAt(n).name}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {/* DRAFT */}
      <h2 className={w.listed}>ฝึกได้ทุกรอบ</h2>
      <ul className={w.always}>
        {EVERY_LOOP.map(({ id, name, tasks }) => (
          <li key={id}>
            <b>{name}</b>
            {tasks[0]}
          </li>
        ))}
      </ul>
    </div>
  );
}
