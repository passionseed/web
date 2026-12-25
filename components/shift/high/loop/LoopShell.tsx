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

/** The frame round every page of the preview: SHIFT High's night, and a strip to change sides. */
export function LoopShell({ children }: { children: ReactNode }) {
  const mentor = usePathname().startsWith(LOOP_ROUTES.queue);
  const { mine, switchTeam, reset } = useLoop();
  return (
    <main className={`${m.page} ${s.night} ${highAnuphan.variable}`}>
      <div className={m.stars} aria-hidden="true" />
      <div className={m.light} aria-hidden="true" />
      <div className={m.grain} aria-hidden="true" />
      <div className={m.wrap}>
        <div className={s.strip}>
          <span>ตัวอย่าง ทีมสมมติ</span>
          <nav aria-label="เลือกฝั่ง">
            <Link href={LOOP_ROUTES.team} aria-current={mentor ? undefined : "page"}>
              น้อง
            </Link>
            <Link href={LOOP_ROUTES.queue} aria-current={mentor ? "page" : undefined}>
              พี่
            </Link>
          </nav>
          <button type="button" onClick={reset}>
            เริ่มใหม่
          </button>
        </div>
        {!mentor && (
          <div className={s.strip}>
            <span>ดูทีมที่</span>
            {MY_TEAMS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={mine.id === id} onClick={() => switchTeam(id)}>
                {label}
              </button>
            ))}
          </div>
        )}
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
