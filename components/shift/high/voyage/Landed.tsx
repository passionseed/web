"use client";

import Link from "next/link";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import h from "@/components/shift/high/loop/home.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import { LOG_LINES } from "@/lib/content/shift-high/voyage";
import { rocketColors } from "@/lib/shift-high/rocket";
import { finished } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { hazeSrc, stretchOf } from "@/lib/shift-high/voyageScene";

import v from "./sky.module.css";
import { useVoyage } from "./VoyageProvider";
import w from "./voyage.module.css";

/** A loop just closed: one still screen with what the team thinks now. The next one opens in a new colour. DRAFT */
export function Landed() {
  const { mine: team } = useVoyage();
  const loops = finished(team);
  const landing = loops.at(-1)?.landing;
  if (!landing) return <Back href={VOYAGE_ROUTES.sky}>ท้องฟ้าของทีม</Back>;
  return (
    <div className={`${h.home} ${w.home}`}>
      <div className={v.haze} aria-hidden="true">
        {/* The colour of the loop that ended. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={hazeSrc(stretchOf(loops.length - 1))} alt="" />
        <span className={v.ship}>
          <Rocket design={rocketColors(1234567)} idPrefix="voyage-rocket" />
        </span>
      </div>
      <section className={h.now}>
        <p>{`บินครบ ${loops.length} รอบ · ${LOG_LINES.think}`}</p>
        <h1>{landing.think}</h1>
        <Link className={h.go} href={VOYAGE_ROUTES.sky}>
          บินต่อ
        </Link>
        <Link className={h.also} href={VOYAGE_ROUTES.log}>
          อ่านบันทึก
        </Link>
      </section>
    </div>
  );
}
