"use client";

import { LifeBuoy, Orbit, ScrollText } from "lucide-react";
import Link from "next/link";

import h from "@/components/shift/high/loop/home.module.css";
import { BEFORE, FIRST_LOOP, HOLE } from "@/lib/content/shift-high/voyage";
import { dayName, finished, isGuided, loopNumber, openLoop, type Voyage } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { goalOf } from "@/lib/shift-high/voyageScene";

import { Sky } from "./Sky";
import v from "./voyage.module.css";
import { useVoyage } from "./VoyageProvider";

/** The student side's first screen: the sky behind everything, one line, one button. */
export function VoyageHome() {
  const { mine: team } = useVoyage();
  const { label, line, button, href } = nowOf(team);
  const goal = goalOf(team, isGuided(team) ? FIRST_LOOP.planets : []);
  const loops = finished(team).length;
  const reply = newReply(team);
  const ahead = isGuided(team) && !openLoop(team) && !team.stuck;
  return (
    <div className={`${h.home} ${v.home}`}>
      <p className={h.team}>{[team.name, loops > 0 && `บินครบ ${loops} รอบ`].filter(Boolean).join(" · ")}</p>
      <Sky key={`${team.id}${loops}`} team={team} goal={goal} />

      <section className={h.now} aria-label="สิ่งที่ต้องทำตอนนี้">
        <p>{label}</p>
        <h1>{line}</h1>
        <Link className={h.go} href={href}>
          {button}
        </Link>
        {ahead && (
          <Link className={h.also} href={VOYAGE_ROUTES.before}>
            {BEFORE.link}
          </Link>
        )}
        {reply && (
          <Link className={h.also} href={VOYAGE_ROUTES.log}>
            {reply}
          </Link>
        )}
      </section>

      <nav className={h.dock} aria-label="ของทีม">
        <Link href={VOYAGE_ROUTES.planets}>
          <span aria-hidden="true">
            <Orbit />
          </span>
          ดาวทั้งหมด
        </Link>
        <Link href={VOYAGE_ROUTES.log}>
          <span aria-hidden="true">
            <ScrollText />
          </span>
          บันทึก
        </Link>
        {!team.stuck && (
          <Link href={VOYAGE_ROUTES.hole}>
            <span aria-hidden="true">
              <LifeBuoy />
            </span>
            ติดอยู่
          </Link>
        )}
      </nav>
    </div>
  );
}

/** The one line and the one button. DRAFT */
function nowOf(team: Voyage): { label: string; line: string; button: string; href: string } {
  const n = loopNumber(team);
  const open = openLoop(team);
  if (team.stuck) return { label: HOLE.coming, line: HOLE.out, button: "ไปต่อ", href: VOYAGE_ROUTES.hole };
  if (open) return { label: `รอบที่ ${n} · ${dayName(open.day)}`, line: open.question, button: "ดูรอบนี้", href: VOYAGE_ROUTES.loop };
  if (isGuided(team)) return { label: "รอบแรก พี่เลือกให้แล้ว", line: FIRST_LOOP.question, button: "เริ่มรอบแรก", href: VOYAGE_ROUTES.plan };
  return { label: `รอบที่ ${n} ทีมเลือกเอง`, line: "ข้อไหนที่เรายังเดาอยู่", button: `เริ่มรอบที่ ${n}`, href: VOYAGE_ROUTES.plan };
}

/** Said while a mentor's words on the last finished loop are the newest thing. */
function newReply(team: Voyage): string | null {
  const loop = finished(team).at(-1);
  return loop && loop.replies.length > 0 ? `อ่านที่พี่ตอบรอบที่ ${finished(team).length}` : null;
}
