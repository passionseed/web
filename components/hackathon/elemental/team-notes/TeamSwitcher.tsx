"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { teamNotesHref } from "@/lib/hackathon/elemental/team-notes";
import { STANDINGS_COPY as C } from "@/lib/hackathon/elemental/team-standings";

export type SwitcherTeam = { teamId: string; label: string; plot: string; rank: number | null };

/**
 * Staff move between teams' notes pages without going back (Big, 2026-12-07):
 * previous / next in standings order, a picker of every team, the team's
 * board, and the all-teams page.
 */
export function TeamSwitcher({ teams, current, boardHref }: { teams: SwitcherTeam[]; current: string; boardHref: string | null }) {
  const router = useRouter();
  const i = teams.findIndex((t) => t.teamId === current);
  const prev = i > 0 ? teams[i - 1] : null;
  const next = i >= 0 && i < teams.length - 1 ? teams[i + 1] : null;
  const step = "inline-flex min-h-[44px] items-center px-3 text-[16px]";
  const off = { border: `1px solid ${G.rule}`, color: G.fine };
  const on = { border: `1px solid ${G.outline}`, color: G.text };

  return (
    <nav className="mb-6 border-b pb-4" style={{ borderColor: G.rule }} aria-label={C.pick}>
      <div className="flex flex-wrap items-center gap-2">
        {prev ? (
          <Link href={teamNotesHref(prev.teamId)} className={step} style={on} aria-label={`${C.prev}: ${prev.label}`}>
            ‹
          </Link>
        ) : (
          <span className={step} style={off} aria-hidden>
            ‹
          </span>
        )}
        <select
          aria-label={C.pick}
          value={i >= 0 ? current : ""}
          onChange={(e) => e.target.value && router.push(teamNotesHref(e.target.value))}
          className="min-h-[44px] min-w-0 flex-1 px-3 text-[16px]"
          style={{ background: G.inputFill, border: `1px solid ${G.inputBorder}`, color: G.text, fontFamily: EL_FONT.body }}
        >
          {i < 0 && <option value="">{C.pick}</option>}
          {teams.map((t) => (
            <option key={t.teamId} value={t.teamId}>
              {t.rank ? `#${t.rank} ` : ""}
              {t.plot} · {t.label}
            </option>
          ))}
        </select>
        {next ? (
          <Link href={teamNotesHref(next.teamId)} className={step} style={on} aria-label={`${C.next}: ${next.label}`}>
            ›
          </Link>
        ) : (
          <span className={step} style={off} aria-hidden>
            ›
          </span>
        )}
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 text-[16px]">
        {boardHref && (
          <a href={boardHref} target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center underline underline-offset-4" style={{ color: G.text }}>
            {C.openBoard}
          </a>
        )}
        <Link href="/hackathon/elemental/teams" className="inline-flex min-h-[40px] items-center underline underline-offset-4" style={{ color: G.secondary }}>
          {C.allTeams}
        </Link>
      </p>
    </nav>
  );
}
