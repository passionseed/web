"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";
import s from "@/components/shift/high/loop/loop.module.css";
import m from "@/components/shift/high/map/map.module.css";
import { finished } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { STUDENT_TEAMS } from "@/lib/shift-high/voyageSample";
import { stretchOf } from "@/lib/shift-high/voyageScene";

import sky from "./sky.module.css";
import v from "./voyage.module.css";
import { useVoyage } from "./VoyageProvider";

const CALM: readonly string[] = [VOYAGE_ROUTES.plan, VOYAGE_ROUTES.land, VOYAGE_ROUTES.before, VOYAGE_ROUTES.hole];

/** How the home sky opens: "in" from the whole map, "land" from a flight that ended over the same world. */
function cameraFor(path: string, cameFrom: string | null): "in" | "land" | undefined {
  if (path === VOYAGE_ROUTES.sky && cameFrom === VOYAGE_ROUTES.fly) return "land";
  if (path === VOYAGE_ROUTES.sky && cameFrom === VOYAGE_ROUTES.planets) return "in";
  return undefined;
}

/** The frame round every page of the preview: SHIFT High's night, and a folded strip to change sides or teams. */
export function VoyageShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const mentor = path.startsWith(VOYAGE_ROUTES.mentor);
  // One question a screen, in still grey fog. The mentor side has no voyage of its own, so it stays in the first colour.
  const calm = CALM.some((route) => path === route);
  const { mine, switchTeam, reset, cameFrom } = useVoyage();
  const { night, air, soft, ink } = stretchOf(mentor ? 0 : finished(mine).length);
  return (
    <main className={`${m.page} ${s.night} ${v.voyage} ${highAnuphan.variable}`} data-camera={cameraFor(path, cameFrom)} style={{ "--bg": night, "--air": air, "--soft": soft, "--navy": ink } as CSSProperties}>
      <div className={m.stars} aria-hidden="true" />
      <div className={sky.air} data-calm={calm ? "true" : undefined} aria-hidden="true" />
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
