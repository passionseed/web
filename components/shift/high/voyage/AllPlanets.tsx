"use client";

import Link from "next/link";

import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import m from "@/components/shift/high/map/map.module.css";
import { PLANETS } from "@/lib/content/shift-high/voyage";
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
      <h1 className={m.title}>ดาวทั้งหมด</h1>
      <StarMap team={team} />
      <h2 className={w.listed}>ดูเป็นรายการ</h2>
      <ul className={s.queue}>
        {PLANETS.map(({ n, name }) => {
          const { now, ever } = planetUse(team, n);
          return (
            <li key={n}>
              <Link href={VOYAGE_ROUTES.planet(n)}>
                <Planet n={n} size={46} />
                <span>
                  <b>{name}</b>
                  <span>{[now, ever].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
