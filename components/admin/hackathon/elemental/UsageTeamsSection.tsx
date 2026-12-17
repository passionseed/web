"use client";

import Link from "next/link";
import { useState } from "react";

import { ELEMENT_KEYS, ELEMENT_LABELS } from "@/lib/elemental/core/elements";
import {
  boardsRowHref,
  filterByElement,
  plotName,
  sinceLabel,
  sortQuietFirst,
  sparkBars,
  teamTone,
  toneCounts,
  type ElementFilter,
  type TeamTone,
  type UsageTeam,
} from "@/lib/hackathon/elemental/board-usage";
import { ELEMENT_EMOJI } from "@/lib/hackathon/elemental/boards-overview";
import { cn } from "@/lib/utils";

import { DashSection, QuietNotice } from "./ProgressMeter";

/**
 * Every live team, quietest first, so mentors know whom to nudge. Plot
 * numbers and elements only: team names stay on the boards page.
 */

const TONE_TEXT: Record<TeamTone, string> = {
  zero: "text-red-700 dark:text-red-400",
  light: "text-amber-700 dark:text-amber-400",
  active: "text-foreground",
};

const TONE_LABEL: Record<TeamTone, string> = { zero: "zero", light: "1 to 20", active: "20+" };

const SPARK_H = 16;

function Sparkline({ days }: { days: number[] }) {
  const bars = sparkBars(days, SPARK_H);
  return (
    <svg
      viewBox={`0 0 ${days.length * 4} ${SPARK_H}`}
      className="h-4 w-14 shrink-0 text-muted-foreground"
      role="img"
      aria-label={`Edits per day, last 7 days: ${days.join(", ")}`}
    >
      {bars.map((h, i) => (
        <rect
          key={i}
          x={i * 4 + 0.5}
          y={SPARK_H - Math.max(h, 0.75)}
          width={3}
          height={Math.max(h, 0.75)}
          className={cn(h > 0 ? (i === days.length - 1 ? "fill-primary" : "fill-current") : "fill-border")}
        />
      ))}
    </svg>
  );
}

function Chip({ active, label, count, onClick }: { active: boolean; label: string; count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 text-sm transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-primary bg-primary/10 font-medium text-foreground"
          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <span>{label}</span>
      <span className="text-xs tabular-nums text-muted-foreground">{count}</span>
    </button>
  );
}

function TeamRow({ team, nowMs }: { team: UsageTeam; nowMs: number }) {
  const tone = teamTone(team.editsToday);
  return (
    <li>
      <Link
        href={boardsRowHref(team.element, team.slot)}
        className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-0.5 px-1 py-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex min-w-0 items-baseline gap-1.5 text-sm font-medium">
          <span role="img" aria-label={ELEMENT_LABELS[team.element].en}>
            {ELEMENT_EMOJI[team.element]}
          </span>
          <span className="tabular-nums">{plotName(team.slot)}</span>
        </span>
        <Sparkline days={team.days7} />
        <span className={cn("w-12 text-right text-base font-medium tabular-nums", TONE_TEXT[tone])}>
          {team.editsToday}
        </span>
        <span className="col-span-3 text-xs tabular-nums text-muted-foreground">
          24h {team.edits24h} · {team.editors24h} of {team.teamSize} editing · last {sinceLabel(team.lastEditAt, nowMs)}
        </span>
      </Link>
    </li>
  );
}

export function UsageTeamsSection({ teams, nowMs }: { teams: UsageTeam[]; nowMs: number }) {
  const [filter, setFilter] = useState<ElementFilter>("all");
  const visible = sortQuietFirst(filterByElement(teams, filter));
  const tones = toneCounts(teams);
  const byElement = Object.fromEntries(ELEMENT_KEYS.map((el) => [el, teams.filter((t) => t.element === el).length]));

  return (
    <DashSection
      id="usage-teams"
      title="Teams, quietest first"
      meta={
        <span className="tabular-nums">
          today: {tones.zero} {TONE_LABEL.zero} · {tones.light} at {TONE_LABEL.light} · {tones.active} at {TONE_LABEL.active}
        </span>
      }
    >
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter teams by element">
        <Chip active={filter === "all"} label="All" count={teams.length} onClick={() => setFilter("all")} />
        {ELEMENT_KEYS.map((el) => (
          <Chip
            key={el}
            active={filter === el}
            label={`${ELEMENT_EMOJI[el]} ${ELEMENT_LABELS[el].en}`}
            count={byElement[el] ?? 0}
            onClick={() => setFilter(el)}
          />
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="mt-4">
          <QuietNotice>{teams.length === 0 ? "No live teams yet." : "No teams in this element."}</QuietNotice>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 border-b px-1 pb-2 text-xs text-muted-foreground">
            <span>Plot</span>
            <span className="w-14">7 days</span>
            <span className="w-12 text-right">Today</span>
          </div>
          <ul className="divide-y">
            {visible.map((t) => (
              <TeamRow key={t.teamId} team={t} nowMs={nowMs} />
            ))}
          </ul>
        </>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Counts saves on a team&apos;s own board by its own students, the same rule as check-in. Staff, mentor and bot
        saves never count. Tap a team to open its row on the boards page.
      </p>
    </DashSection>
  );
}
