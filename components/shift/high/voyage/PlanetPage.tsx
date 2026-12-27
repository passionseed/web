"use client";

import { Fold } from "@/components/shift/high/loop/Fold";
import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import m from "@/components/shift/high/map/map.module.css";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { SafetyRules } from "@/components/shift/high/stops/SafetyRules";
import { VOYAGE_SAFETY } from "@/lib/content/shift-high/safety";
import { lessonHref } from "@/lib/content/shift-high/stops";
import { type Planet, planetOf } from "@/lib/content/shift-high/voyage";
import { openLoop, usedIn } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import v from "./voyage.module.css";
import { useVoyage } from "./VoyageProvider";

/** One planet: knowledge to use, open from day one. One small thing to do, the rest folded. */
export function PlanetPage({ n }: { n: number }) {
  const { mine: team } = useVoyage();
  const planet = planetOf(n);
  const used = usedIn(team, n);
  const flying = openLoop(team)?.planets.includes(n);
  return (
    <div className={s.form}>
      <Back href={flying ? VOYAGE_ROUTES.loop : VOYAGE_ROUTES.sky}>{flying ? "รอบนี้" : "ท้องฟ้าของทีม"}</Back>
      <header className={s.stopHead}>
        <PlanetIcon station={n} size={76} />
        <div>
          <p className={s.soft}>{used.length > 0 ? `ใช้แล้วในรอบ ${used.join(", ")}` : "ยังไม่เคยใช้"}</p>
          <h1 className={m.title}>{planet.question}</h1>
        </div>
      </header>
      <p className={v.do}>
        <small>{used.length > 0 ? "มาอีกรอบ ไปให้ไกลกว่าเดิม" : "ลองทำกับ 1 คน"}</small>
        {used.length > 0 ? planet.deeper : planet.first}
      </p>
      <SafetyRules rules={VOYAGE_SAFETY} />
      <div className={s.folds}>
        {planet.how && <How how={planet.how} />}
        {planet.lessons && (
          <Fold label="บทเรียนสั้นๆ">
            <ul className={s.links}>
              {planet.lessons.map(({ id, label, name }) => (
                <li key={id}>
                  <a className={s.link} href={lessonHref(id)} target="_blank" rel="noreferrer">
                    {label}
                  </a>
                  {name && <small>{name}</small>}
                </li>
              ))}
            </ul>
          </Fold>
        )}
        <Fold label="รู้เรื่องนี้ดีแล้ว เมื่อไหร่" hint="ไม่ต้องครบในรอบเดียว">
          <Lines lines={planet.know} />
          {planet.honest && <p>{planet.honest}</p>}
        </Fold>
      </div>
    </div>
  );
}

function How({ how }: { how: NonNullable<Planet["how"]> }) {
  return (
    <>
      <Fold label={how.label}>
        <Lines lines={how.steps} />
      </Fold>
      {how.more && (
        <Fold label={how.more.label}>
          <Lines lines={how.more.steps} />
        </Fold>
      )}
    </>
  );
}

const Lines = ({ lines }: { lines: readonly string[] }) => (
  <ul className={s.list}>
    {lines.map((line) => (
      <li key={line}>{line}</li>
    ))}
  </ul>
);
