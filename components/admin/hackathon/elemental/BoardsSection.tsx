"use client";

import { useState } from "react";

import { EVIDENCE_BOXES, EVIDENCE_ZONES, type EvidenceZone } from "@/lib/elemental/board/contract";
import { ELEMENT_KEYS, ELEMENT_LABELS } from "@/lib/elemental/core/elements";
import {
  activityFor,
  boardOpenHref,
  ELEMENT_EMOJI,
  filterCounts,
  filterTeamBoards,
  HAS_BOX_STATE,
  teamDisplayName,
  testColumnSummary,
  type ActivityTone,
  type BoardFilter,
  type TeamBoardRow,
} from "@/lib/hackathon/elemental/boards-overview";
import { boardsRowId } from "@/lib/hackathon/elemental/board-usage";
import { cn } from "@/lib/utils";

import { DashSection, QuietNotice } from "./ProgressMeter";

/** Short staff names for the board's six columns, left to right. */
const COLUMN_LABEL: Record<EvidenceZone, string> = {
  map: "map",
  target: "who",
  interview: "talks",
  problem: "problem",
  idea: "features",
  test: "tests",
  pitch: "pitch",
};

const ACTIVITY_DOT: Record<ActivityTone, string> = {
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
};

const ACTIVITY_TEXT: Record<ActivityTone, string> = {
  green: "text-emerald-700 dark:text-emerald-400",
  amber: "text-amber-700 dark:text-amber-400",
  red: "text-red-700 dark:text-red-400",
};

function EvidenceBoxesCell() {
  return (
    <div className="flex flex-wrap items-center gap-1" aria-label="Evidence boxes E1.1 to E3.2: not tracked yet">
      {EVIDENCE_BOXES.map((box) => (
        <span
          key={box}
          title={`${box}: ticks come with the evidence-loop work`}
          className="inline-flex h-6 min-w-[2.1rem] items-center justify-center rounded border border-dashed border-border/80 bg-muted/40 px-1 font-mono text-[10px] tabular-nums text-muted-foreground/70"
        >
          {box}
        </span>
      ))}
    </div>
  );
}

function FilterChip({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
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

export function BoardsSection({
  rows,
  nowMs,
  boardsMigrationPending,
  id = "team-boards",
  title = "Team boards",
}: {
  rows: TeamBoardRow[];
  nowMs: number;
  boardsMigrationPending: boolean;
  id?: string;
  title?: string;
}) {
  const [filter, setFilter] = useState<BoardFilter>("all");
  const counts = filterCounts(rows, nowMs);
  const visible = filterTeamBoards(rows, filter, nowMs);

  const chips: { id: BoardFilter; label: string; count: number }[] = [
    { id: "all", label: "All", count: counts.all },
    { id: "stuck", label: "Stuck 24h+", count: counts.stuck },
    // Box late chip stays hidden until HAS_BOX_STATE becomes true.
    ...(HAS_BOX_STATE ? [] : []),
    ...ELEMENT_KEYS.map((el) => ({
      id: el as BoardFilter,
      label: `${ELEMENT_EMOJI[el]} ${ELEMENT_LABELS[el].en}`,
      count: counts.byElement[el],
    })),
  ];

  return (
    <DashSection
      id={id}
      title={title}
      meta={
        <span className="tabular-nums">
          {counts.all} live {counts.all === 1 ? "team" : "teams"} · {counts.stuck} stuck 24h+
        </span>
      }
    >
      {boardsMigrationPending && (
        <div className="mb-4">
          <QuietNotice>
            Per-team whiteboard links are not set up in the database yet (waiting on the elemental_boards.team_id
            migration). Live teams are listed below without board data.
          </QuietNotice>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter team boards">
        {chips.map((chip) => (
          <FilterChip
            key={chip.id}
            active={filter === chip.id}
            label={chip.label}
            count={chip.count}
            onClick={() => setFilter(chip.id)}
          />
        ))}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Boxes E1.1 to E3.2 stay empty for now: ticks come with the evidence-loop work. Team names as the teams typed
        them (hover one for its plot); student names stay off this screen.
      </p>

      {rows.length === 0 ? (
        <div className="mt-4">
          <QuietNotice>No live teams yet. Teams appear here once they hold a slot on the island.</QuietNotice>
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-4">
          <QuietNotice>
            No teams match this filter.{" "}
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="underline underline-offset-2 hover:text-foreground"
            >
              Show all teams
            </button>
          </QuietNotice>
        </div>
      ) : (
        <div className="-mx-4 mt-4 overflow-x-auto sm:-mx-5">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="py-2 pl-4 pr-3 font-normal sm:pl-5">
                  Team
                </th>
                <th scope="col" className="py-2 pr-3 font-normal">
                  Boxes (E1.1 to E3.2)
                </th>
                <th scope="col" className="py-2 pr-3 font-normal">
                  Notes per column
                </th>
                <th scope="col" className="py-2 pr-3 font-normal">
                  Prototype · change
                </th>
                <th scope="col" className="py-2 pr-3 font-normal">
                  Board activity
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-normal sm:pr-5">
                  Board
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visible.map((row) => {
                const activity = activityFor(row.lastEdited, nowMs);
                const href = boardOpenHref(row.boardId, row.frameId);
                return (
                  <tr
                    key={row.teamId}
                    id={boardsRowId(row.element, row.slot)}
                    className="scroll-mt-20 align-middle target:bg-primary/5"
                  >
                    <td className="py-3 pl-4 pr-3 font-medium sm:pl-5" title={row.plot}>
                      <span className="flex max-w-[16rem] items-baseline gap-1.5">
                        <span role="img" aria-label={ELEMENT_LABELS[row.element].en}>
                          {ELEMENT_EMOJI[row.element]}
                        </span>
                        <span className="min-w-0 break-words">{teamDisplayName(row)}</span>
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <EvidenceBoxesCell />
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 tabular-nums">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        {EVIDENCE_ZONES.map((zone) => (
                          <span key={zone} className="inline-flex items-baseline gap-1">
                            <span className="text-muted-foreground">{COLUMN_LABEL[zone]}</span>
                            <span
                              className={cn(
                                "font-medium",
                                row.columns[zone] > 0 ? "text-foreground" : "text-muted-foreground",
                              )}
                            >
                              {row.columns[zone]}
                            </span>
                            {zone === "map" && row.mapArrows > 0 ? (
                              <span className="text-muted-foreground" title="arrows between map notes">
                                · {row.mapArrows} arrows
                              </span>
                            ) : null}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-xs tabular-nums text-muted-foreground">
                      {!row.boardId ? (
                        <span>No board yet</span>
                      ) : !row.frameId ? (
                        <span>Team frame missing</span>
                      ) : (
                        <span className="text-foreground">{testColumnSummary(row)}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-xs tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn("h-2 w-2 shrink-0 rounded-full", ACTIVITY_DOT[activity.tone])}
                          aria-hidden="true"
                        />
                        <span className={cn("font-medium", ACTIVITY_TEXT[activity.tone])}>{activity.label}</span>
                      </div>
                      <div className="mt-0.5 text-muted-foreground">
                        {row.editorsLast24h} {row.editorsLast24h === 1 ? "editor" : "editors"} (24h)
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-right sm:pr-5">
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center rounded-md border border-border px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Open board ↗
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">No board</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </DashSection>
  );
}
