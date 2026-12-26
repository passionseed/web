"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";
import m from "@/components/shift/high/map/map.module.css";
import { MY_TEAMS } from "@/lib/shift-high/loopSample";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";

/** The frame round every page of the preview: SHIFT High's night, and a folded strip to change sides or teams. */
export function LoopShell({ children }: { children: ReactNode }) {
  const mentor = usePathname().startsWith(LOOP_ROUTES.queue);
  const { mine, switchTeam, reset } = useLoop();
  return (
    <main className={`${m.page} ${s.night} ${highAnuphan.variable}`}>
      <div className={m.stars} aria-hidden="true" />
      <div className={m.light} aria-hidden="true" />
      <div className={m.grain} aria-hidden="true" />
      <div className={m.wrap}>
        {/* For whoever reviews the preview. Folded, so a page looks as a team would see it. */}
        <details className={s.review} key={`${mentor}${mine.id}`}>
          <summary>{`ตัวอย่าง · ${mentor ? "ฝั่งพี่" : (MY_TEAMS.find((team) => team.id === mine.id)?.label ?? mine.name)}`}</summary>
          <div className={s.strip}>
            <nav aria-label="เลือกฝั่ง">
              <Link href={LOOP_ROUTES.team} aria-current={mentor ? undefined : "page"}>
                น้อง
              </Link>
              <Link href={LOOP_ROUTES.queue} aria-current={mentor ? "page" : undefined}>
                พี่
              </Link>
            </nav>
            {mentor && <Link href={LOOP_ROUTES.pings}>แจ้งเตือนบน Discord</Link>}
            <button type="button" onClick={reset}>
              เริ่มใหม่
            </button>
          </div>
          {!mentor && (
            <div className={s.strip}>
              <span>ทีมที่</span>
              {MY_TEAMS.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={mine.id === id} onClick={() => switchTeam(id)}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </details>
        {children}
      </div>
    </main>
  );
}

export function Back({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className={s.back} href={href}>
      ← {children}
    </Link>
  );
}
