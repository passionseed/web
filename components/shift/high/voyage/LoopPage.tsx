"use client";

import Link from "next/link";

import { Fold } from "@/components/shift/high/loop/Fold";
import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import m from "@/components/shift/high/map/map.module.css";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { SafetyRules } from "@/components/shift/high/stops/SafetyRules";
import { VOYAGE_SAFETY } from "@/lib/content/shift-high/safety";
import { CAPTAIN, LADDER, LADDER_COPY, planetOf, wayLabel } from "@/lib/content/shift-high/voyage";
import { dayName, loopNumber, openLoop, usedIn, type Voyage } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import { LoopLines, Replies } from "./LoopEntry";
import v from "./voyage.module.css";
import { useVoyage } from "./VoyageProvider";

/** The loop being flown: what to do with whom, the planets that help, and the way to close it. */
export function LoopPage() {
  const { mine: team } = useVoyage();
  const loop = openLoop(team);
  if (!loop) return <Back href={VOYAGE_ROUTES.sky}>ท้องฟ้าของทีม</Back>;
  return (
    <div className={s.form}>
      <Back href={VOYAGE_ROUTES.sky}>ท้องฟ้าของทีม</Back>
      <p className={s.soft}>{`รอบที่ ${loopNumber(team)} · ${dayName(loop.day)} · ${wayLabel(loop.way)}: ${loop.role}`}</p>
      <h1 className={m.title}>{loop.question}</h1>
      <LoopLines loop={loop} />
      <Replies loop={loop} />
      <p className={v.captain}>
        <b>{`กัปตัน ${loop.captains.join(" และ ")}`}</b>
        {loop.circle === "home" ? CAPTAIN.home : CAPTAIN.together}
      </p>
      {loop.circle === "known" && <p className={s.wait}>{VOYAGE_SAFETY.elsewhere}</p>}
      <PlanetLinks team={team} planets={loop.planets} />
      <Link className={s.main} href={VOYAGE_ROUTES.land}>
        ไปเจอมาแล้ว
      </Link>
      <SafetyRules rules={VOYAGE_SAFETY} />
      <div className={s.folds}>
        <Fold label="ไปทางไหนต่อดี">
          <p>{LADDER_COPY.how}</p>
          <ol className={s.list}>
            {LADDER.map(({ value, label }) => (
              <li key={value}>{label}</li>
            ))}
          </ol>
        </Fold>
        <Fold label="เปลี่ยนคนหรือวัน">
          <Link className={s.link} href={VOYAGE_ROUTES.plan}>
            แก้แผนของรอบนี้
          </Link>
        </Fold>
      </div>
    </div>
  );
}

/** The knowledge this loop uses, each with its one small thing to do: a further one when the team has been there. */
function PlanetLinks({ team, planets }: { team: Voyage; planets: readonly number[] }) {
  return (
    <ul className={`${s.queue} ${v.use}`}>
      {planets.map((n) => {
        const planet = planetOf(n);
        return (
          <li key={n}>
            <Link href={VOYAGE_ROUTES.planet(n)}>
              <PlanetIcon station={n} size={44} />
              <span>
                <b>{planet.name}</b>
                <span>{usedIn(team, n).length > 0 ? planet.deeper : planet.first}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
