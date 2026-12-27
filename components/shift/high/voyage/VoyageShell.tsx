"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";
import s from "@/components/shift/high/loop/loop.module.css";
import m from "@/components/shift/high/map/map.module.css";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { STUDENT_TEAMS } from "@/lib/shift-high/voyageSample";

import { useVoyage } from "./VoyageProvider";

/** The frame round every page of the preview: SHIFT High's night, and a folded strip to change sides or teams. */
export function VoyageShell({ children }: { children: ReactNode }) {
  const mentor = usePathname().startsWith(VOYAGE_ROUTES.mentor);
  const { mine, switchTeam, reset } = useVoyage();
  return (
    <main className={`${m.page} ${s.night} ${highAnuphan.variable}`}>
      <div className={m.stars} aria-hidden="true" />
      <div className={m.light} aria-hidden="true" />
      <div className={m.grain} aria-hidden="true" />
      <div className={m.wrap}>
        {/* For whoever reviews the preview. Folded, so a page looks as a team would see it. */}
        <details className={s.review} key={`${mentor}${mine.id}`}>
          <summary>{`ตัวอย่าง · ${mentor ? "ฝั่งพี่" : (STUDENT_TEAMS.find((team) => team.id === mine.id)?.label ?? mine.name)}`}</summary>
          <div className={s.strip}>
            <nav aria-label="เลือกฝั่ง">
              <Link href={VOYAGE_ROUTES.sky} aria-current={mentor ? undefined : "page"}>
                น้อง
              </Link>
              <Link href={VOYAGE_ROUTES.mentor} aria-current={mentor ? "page" : undefined}>
                พี่
              </Link>
            </nav>
            <button type="button" onClick={reset}>
              เริ่มใหม่
            </button>
          </div>
          {!mentor && (
            <div className={s.strip}>
              {STUDENT_TEAMS.map(({ id, label }) => (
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
