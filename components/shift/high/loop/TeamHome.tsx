"use client";

import { BookOpen, CalendarDays, StickyNote } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { focusOf, hasNewWork, LAST_STOP, lastSend, type LoopTeam, nextStep, repairOf, shortDay, waitingFor, workStop } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { rocketColors } from "@/lib/shift-high/rocket";

import h from "./home.module.css";
import { useLoop } from "./LoopProvider";

/** The student side's first screen: one picture, one line, one button. Everything else is one tap away, never here. */
export function TeamHome() {
  const { mine: team, added } = useLoop();
  const { label, line, button, href, also } = nowOf(team, hasNewWork(team, added));
  return (
    <div className={h.home}>
      <p className={h.team}>{team.name}</p>
      <StopDots at={team.stop} finished={team.finished} />

      <div className={h.sky} aria-hidden="true">
        <span className={h.planet}>
          <PlanetIcon station={team.stop} size={250} />
        </span>
        <Rocket key={team.stop} className={h.rocket} design={rocketColors(1234567)} idPrefix="loop-rocket" />
      </div>

      <section className={h.now} aria-label="สิ่งที่ต้องทำตอนนี้">
        <p>{label}</p>
        <h1>{line}</h1>
        <Link className={h.go} href={href}>
          {button}
        </Link>
        {also && (
          <Link className={h.also} href={also.href}>
            {also.label}
          </Link>
        )}
      </section>

      <nav className={h.dock} aria-label="ของทีม">
        <DockLink href={LOOP_ROUTES.board(workStop(team))} icon={<StickyNote />}>
          บอร์ด
        </DockLink>
        <DockLink href={LOOP_ROUTES.book} icon={<CalendarDays />}>
          {team.talk ? `คุย ${shortDay(team.talk.at)}` : "นัดพี่"}
        </DockLink>
        <DockLink href={LOOP_ROUTES.story} icon={<BookOpen />}>
          เรื่องของเรา
        </DockLink>
      </nav>
    </div>
  );
}

type Now = { label: string; line: string; button: string; href: string; also?: { label: string; href: string } };

/** The one line and the one button. Which step it is comes from nextStep (lib/shift-high/loop.ts). DRAFT */
function nowOf(team: LoopTeam, fresh: boolean): Now {
  const step = nextStep(team);
  const stop = workStop(team);
  if (step === "finished") return { label: `ครบ ${LAST_STOP} สถานี`, line: "จบแล้ว เอาไปเล่าต่อได้เลย", button: "ดูเรื่องของเรา", href: LOOP_ROUTES.story };

  const tellDay = waitingFor(team) ? { label: "ทำแล้ว บอกวัน", href: LOOP_ROUTES.send } : undefined;
  if (step === "book") {
    const label = lastSend(team)?.status === "waiting" ? "ส่งแล้ว รอพี่ดู" : "ส่งแล้ว";
    return { label, line: "นัดคุยกับพี่", button: "เลือกเวลา", href: LOOP_ROUTES.book, also: tellDay };
  }

  const now = { label: labelOf(team), line: focusOf(team) };
  if (step === "send" && fresh) return { ...now, button: "ทำแล้ว ส่งให้พี่ดู", href: LOOP_ROUTES.send };
  return { ...now, button: step === "talk" ? "ทำต่อ" : "เริ่มเลย", href: LOOP_ROUTES.stop(stop), also: tellDay };
}

/** Whose idea the line is: the mentor's talk, a block the team went back to, or simply the stop. */
function labelOf(team: LoopTeam): string {
  const back = repairOf(team);
  if (back) return `กลับไปเช็ก: ${back.name}`;
  return team.focus?.by === "note" ? `สถานี ${team.stop} · ที่คุยกับพี่ไว้` : `สถานี ${team.stop}`;
}

function StopDots({ at, finished }: { at: number; finished: boolean }) {
  return (
    <div className={h.dots} role="img" aria-label={finished ? `ผ่านครบ ${LAST_STOP} สถานี` : `สถานี ${at} จาก ${LAST_STOP}`}>
      {Array.from({ length: LAST_STOP }, (_, i) => (
        <i key={i} data-on={finished || i + 1 < at ? "passed" : i + 1 === at ? "here" : undefined} />
      ))}
    </div>
  );
}

function DockLink({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link href={href}>
      <span aria-hidden="true">{icon}</span>
      {children}
    </Link>
  );
}
