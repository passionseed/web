"use client";

import Link from "next/link";

import { Fold } from "@/components/shift/high/loop/Fold";
import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import m from "@/components/shift/high/map/map.module.css";
import { CAPTAIN, DONE, OK_COPY, OPENERS, planetOf, wayLabel } from "@/lib/content/shift-high/voyage";
import { dayName, haveMet, loopNumber, openLoop, usedIn, type Voyage, waitsForOk } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import { BeforeYouGo } from "./BeforeYouGo";
import { LoopLines, PromptsFold, Replies } from "./LoopEntry";
import { Planet } from "./Planet";
import v from "./voyage.module.css";
import { planKey, useVoyage } from "./VoyageProvider";

/** The loop being flown: what to do with whom, the planets that help, and the way to close it. */
export function LoopPage() {
  const { mine: team, setDraft, update } = useVoyage();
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
        {CAPTAIN.with[loop.circle]}
      </p>
      {waitsForOk(loop) && <p className={s.wait}>{OK_COPY.waiting}</p>}
      {loop.okBy && <p className={s.strong}>{OK_COPY.given}</p>}
      <PlanetLinks team={team} planets={loop.planets} />
      {loop.day === null ? (
        <Link className={s.main} href={VOYAGE_ROUTES.plan} onClick={() => setDraft(planKey(team), { at: "day" })}>
          นัดได้แล้ว ใส่วัน
        </Link>
      ) : (
        <Link className={s.main} href={VOYAGE_ROUTES.land} onClick={() => update(team.id, haveMet)}>
          {DONE[loop.circle]}
        </Link>
      )}
      <p className={v.opener}>
        <small>{OPENERS[loop.circle].label}</small>
        {`“${OPENERS[loop.circle].line}”`}
      </p>
      <div className={s.folds}>
        <BeforeYouGo circle={loop.circle} />
        <PromptsFold />
        <Fold label="เปลี่ยนคน วัน หรือวิธี">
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
              <Planet n={n} size={44} />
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
