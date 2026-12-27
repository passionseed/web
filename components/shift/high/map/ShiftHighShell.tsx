import Link from "next/link";
import type { ReactNode } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";

import s from "./map.module.css";

/** "discord" is the link page: not in the tabs, so no tab is marked. */
type Tab = "map" | "skills" | "mentor" | "mentor-teams" | "team" | "discord";

/**
 * The frame around every SHIFT High page. The map and the skills are one sky with one control of
 * its own (in SkyMap), so the top only carries small links: the whole curriculum on one page, and
 * the mentors' page for mentors.
 *
 * `inSite`: the page sits inside SiteChrome (components/site), whose floating header already
 * carries the logo, so the top row starts below that header and Shift[High] becomes a small link back.
 * The header's height is `--site-nav-h` (site.css), for anything sticky in the sky.
 */
export function ShiftHighShell({
  tab,
  title,
  lead,
  showMentor,
  inSite = false,
  children,
}: {
  tab: Tab;
  title: string;
  lead: string;
  showMentor: boolean;
  inSite?: boolean;
  children: ReactNode;
}) {
  return (
    <main className={`${s.page} ${highAnuphan.variable}`}>
      <div className={s.stars} aria-hidden="true" />
      <div className={s.light} aria-hidden="true" />
      <div className={s.grain} aria-hidden="true" />
      <div className={s.wrap} style={inSite ? { paddingTop: "calc(var(--site-nav-h) + 12px)" } : undefined}>
        <div className={s.top}>
          {inSite ? (
            <p className={s.nav} style={{ margin: "0 0 0 -10px" }}>
              <Link href="/shift-high">← Shift[High]</Link>
            </p>
          ) : (
            <Link className={s.wordmark} href="/shift-high">
              Shift[High]
            </Link>
          )}
          <nav className={s.nav} aria-label="SHIFT High">
            {(tab === "mentor" || tab === "mentor-teams" || tab === "team") && <Link href="/shift-high/map">แผนที่</Link>}
            <Link href="/shift-high/team" aria-current={tab === "team" ? "page" : undefined}>
              ทีมเรา
            </Link>
            <Link href="/shift-high/curriculum">ดูทั้งหมด</Link>
            {showMentor && (
              <Link href="/shift-high/mentor/teams" aria-current={tab === "mentor-teams" ? "page" : undefined}>
                ตรวจคำตอบ
              </Link>
            )}
            {showMentor && (
              <Link href="/shift-high/mentor" aria-current={tab === "mentor" ? "page" : undefined}>
                ให้เลเวล
              </Link>
            )}
          </nav>
        </div>
        <h1 className={s.title}>{title}</h1>
        <p className={s.lead}>{lead}</p>
        {children}
      </div>
    </main>
  );
}
