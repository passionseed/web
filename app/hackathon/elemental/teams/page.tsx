import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { ELEMENT_CHAPTERS } from "@/components/hackathon/elemental/media";
import { MentorGate } from "@/components/hackathon/elemental/team-evidence/MentorGate";
import { EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import type { RankZone } from "@/lib/hackathon/elemental/island-rank";
import { teamNotesHref } from "@/lib/hackathon/elemental/team-notes";
import { quietFor, STANDINGS_COPY as C, type Standing } from "@/lib/hackathon/elemental/team-standings";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { checkMentorAccess } from "@/lib/supabase/elemental-mentor-access";
import { loadTeamStandings } from "@/lib/supabase/elemental-team-standings";
import { createClient } from "@/utils/supabase/server";

// Scores and boards change by the minute.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ภาพรวมทุกทีม | Elemental Hackathon",
  robots: { index: false, follow: false },
};

const PATH = "/hackathon/elemental/teams";

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
      <div className="mx-auto max-w-[760px] px-5 pb-16 pt-8" lang="th">
        <p className="text-[15px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
          Elemental Hackathon
        </p>
        <h1 className="mt-2 text-[30px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          {C.title}
        </h1>
        {children}
      </div>
    </main>
  );
}

/**
 * /hackathon/elemental/teams: every live team for staff and mentors (Big,
 * 2026-12-07). Same access check as the team boards (Host, Safety, Helper,
 * Mentor on Discord, or a site admin). Island rank order, the cut lines, each
 * team's staff score, evidence and last board activity, and the teams to check
 * on first (?show=lag). Each row links to the team's notes page, where staff
 * write a memo or a message the bot posts in the team's channel, and to its board.
 */
export default async function TeamStandingsPage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const access = await checkMentorAccess(user, ELEMENTAL_EVENT_EDITION);
  if (!access.ok) {
    return (
      <Shell>
        <MentorGate reason={access.reason} path={PATH} />
      </Shell>
    );
  }

  const params = await searchParams;
  const lagOnly = (Array.isArray(params.show) ? params.show[0] : params.show) === "lag";
  const now = new Date();
  const standings = await loadTeamStandings(now);

  return (
    <Shell>
      <p className="mt-2 text-[16px] leading-[1.5]" style={{ color: G.secondary }}>
        {C.lead}
      </p>
      <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: G.fine }}>
        {C.rule}
      </p>
      {standings === null ? (
        <p className="mt-8 px-4 py-3 text-[17px]" style={{ border: `1px solid ${G.error}` }} role="alert">
          {C.failed}
        </p>
      ) : (
        <>
          <Tabs lagOnly={lagOnly} total={standings.length} lagging={standings.filter((s) => s.lag.length > 0).length} />
          <StandingsList standings={lagOnly ? standings.filter((s) => s.lag.length > 0) : standings} nowMs={now.getTime()} lagOnly={lagOnly} />
        </>
      )}
    </Shell>
  );
}

function Tabs({ lagOnly, total, lagging }: { lagOnly: boolean; total: number; lagging: number }) {
  const tab = (on: boolean, href: string, label: string, n: number) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className="inline-flex min-h-[44px] items-center gap-2 px-3 text-[16px]"
      style={{ border: `1px solid ${on ? G.outline : G.rule}`, color: on ? G.text : G.secondary }}
    >
      {label}
      <span className="tabular-nums" style={{ color: G.fine }}>
        {n}
      </span>
    </Link>
  );
  return (
    <nav className="mt-6 flex gap-2" aria-label={C.title}>
      {tab(!lagOnly, PATH, C.all, total)}
      {tab(lagOnly, `${PATH}?show=lag`, C.lagging, lagging)}
    </nav>
  );
}

type Group = { key: RankZone | "unrated"; title: string; rows: Standing[] };

function groupsOf(standings: readonly Standing[]): Group[] {
  const keys: Group["key"][] = ["onsite", "open", "rest", "unrated"];
  return keys
    .map((key) => ({
      key,
      title: key === "unrated" ? C.unrated : C.zone[key],
      rows: standings.filter((s) => (key === "unrated" ? s.zone === null : s.zone === key)),
    }))
    .filter((g) => g.rows.length > 0);
}

function StandingsList({ standings, nowMs, lagOnly }: { standings: Standing[]; nowMs: number; lagOnly: boolean }) {
  if (standings.length === 0) {
    return (
      <p className="mt-6 text-[17px]" style={{ color: G.secondary }}>
        {lagOnly ? C.noLagging : C.noTeams}
      </p>
    );
  }
  return (
    <div className="mt-4">
      {groupsOf(standings).map((g) => (
        <section key={g.key} className="mt-6 border-t pt-4" style={{ borderColor: G.rule }}>
          <h2 className="text-[17px]" style={{ fontWeight: 500, color: G.secondary }}>
            {g.title}
          </h2>
          <ol className="mt-2">
            {g.rows.map((s) => (
              <Row key={s.plot} s={s} nowMs={nowMs} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function Row({ s, nowMs }: { s: Standing; nowMs: number }) {
  const color = ELEMENT_CHAPTERS.find((c) => c.key === s.element)?.color ?? G.outline;
  return (
    <li className="flex items-start gap-3 border-b py-3" style={{ borderColor: G.rule }}>
      <span className="w-9 flex-none pt-0.5 text-right text-[20px] tabular-nums" style={{ fontFamily: EL_FONT.mono, color: s.rank ? G.number : G.fine }}>
        {s.rank ?? "–"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px]" style={{ fontFamily: EL_FONT.mono, color }}>
          {s.plot}
        </p>
        <p className="break-words text-[18px] leading-[1.35]" style={{ fontWeight: 500 }}>
          {s.teamId ? (
            <Link href={teamNotesHref(s.teamId)} className="underline-offset-4 hover:underline">
              {s.label}
            </Link>
          ) : (
            s.label
          )}
        </p>
        <p className="mt-1 text-[15px] tabular-nums" style={{ color: G.secondary }}>
          {C.scoreLine(s.average, s.scorers)} · {C.columns(s.counted)} · {quietFor(s.lastEdited, nowMs)}
          {s.lag.map((r) => (
            <span key={r} className="ml-2 px-1.5 py-0.5 text-[13px]" style={{ border: `1px solid ${G.error}`, color: G.text }}>
              {C.lagBadge[r]}
            </span>
          ))}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-4 text-[15px]">
          {s.teamId && (
            <Link href={teamNotesHref(s.teamId)} className="inline-flex min-h-[40px] items-center underline underline-offset-4" style={{ color: G.text }}>
              {C.notes}
            </Link>
          )}
          {s.boardHref && (
            <a href={s.boardHref} target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center underline underline-offset-4" style={{ color: G.secondary }}>
              {C.board}
            </a>
          )}
        </p>
      </div>
    </li>
  );
}
