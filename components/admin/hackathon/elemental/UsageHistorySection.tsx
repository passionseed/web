import { HAND_IN_DAY, ZERO_TEAMS_GOAL, type HistoryRow } from "@/lib/hackathon/elemental/board-usage";
import { shortDate } from "@/lib/hackathon/elemental/bangkok-date";
import { cn } from "@/lib/utils";

import { DashSection, ProgressBar } from "./ProgressMeter";

/**
 * Day by day from boards going live (4 Dec) to Demo Day (12 Dec): edits,
 * active teams and zero-edit teams, with incidents marked. Server-rendered.
 */

function cell(n: number | null): string {
  return n === null ? "" : n.toLocaleString("en-US");
}

export function UsageHistorySection({ rows }: { rows: HistoryRow[] }) {
  return (
    <DashSection
      id="usage-history"
      title="Day by day"
      meta={<span>goal: under {ZERO_TEAMS_GOAL} teams at zero by {shortDate(HAND_IN_DAY)}</span>}
    >
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-2 font-normal">
              Day
            </th>
            <th scope="col" className="py-2 pr-2 text-right font-normal">
              Edits
            </th>
            <th scope="col" className="py-2 pr-2 font-normal">
              Active teams
            </th>
            <th scope="col" className="py-2 text-right font-normal">
              At zero
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.day} className={cn("align-top", r.status === "upcoming" && "text-muted-foreground")}>
              <td className="py-2.5 pr-2">
                <div className={cn("tabular-nums", r.status === "today" && "font-medium")}>
                  {shortDate(r.day)}
                  {r.status === "today" && <span className="ml-1 text-xs font-normal text-muted-foreground">so far</span>}
                  {r.day === HAND_IN_DAY && <span className="ml-1 text-xs font-normal text-muted-foreground">hand-in</span>}
                </div>
                {r.incidents.map((i) => (
                  <div key={i.from} className="mt-0.5 text-xs text-destructive">
                    {i.label} {i.from} to {i.to}
                  </div>
                ))}
              </td>
              <td className="py-2.5 pr-2 text-right tabular-nums">{cell(r.edits)}</td>
              <td className="w-[38%] py-2.5 pr-2">
                {r.activeTeams !== null && r.liveTeams !== null ? (
                  <div className="space-y-1">
                    <div className="text-xs tabular-nums">
                      <span className="font-medium text-foreground">{r.activeTeams}</span>
                      <span className="text-muted-foreground"> / {r.liveTeams}</span>
                    </div>
                    <ProgressBar
                      value={r.activeTeams}
                      target={r.liveTeams}
                      tone="quiet"
                      label={`Active teams on ${r.day}`}
                    />
                  </div>
                ) : null}
              </td>
              <td
                className={cn(
                  "py-2.5 text-right tabular-nums",
                  r.zeroTeams !== null && r.status !== "upcoming" && r.zeroTeams >= ZERO_TEAMS_GOAL && "text-destructive",
                )}
              >
                {cell(r.zeroTeams)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">
        Active: a live team with at least one edit by its own students that Bangkok day. At zero counts today&apos;s
        live teams, so earlier days compare against the teams live now.
      </p>
    </DashSection>
  );
}
