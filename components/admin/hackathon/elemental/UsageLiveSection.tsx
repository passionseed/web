import {
  dbState,
  HAND_IN_DAY,
  incidentBuckets,
  USAGE_INCIDENTS,
  ZERO_TEAMS_GOAL,
  type UsageSnapshot,
} from "@/lib/hackathon/elemental/board-usage";
import { shortDate } from "@/lib/hackathon/elemental/bangkok-date";
import type { HealthResult } from "@/lib/supabase/elemental-usage";
import { cn } from "@/lib/utils";

import { DashSection, QuietNotice, Stat } from "./ProgressMeter";

/**
 * The top of the usage page: who is editing now, edits per 10 minutes today,
 * and the database's numbers. Server-rendered; AutoRefresh reloads it.
 */

const BUCKETS_PER_DAY = 144;
const HOUR_TICKS = [0, 6, 12, 18, 24];

/** Edits per 10 minutes from Bangkok midnight, as plain bars. Incidents are shaded. */
function TodayChart({ buckets, today }: { buckets: number[]; today: string }) {
  const max = Math.max(1, ...buckets);
  const height = 64;
  const marks = incidentBuckets(USAGE_INCIDENTS, today);
  const peak = buckets.reduce((best, v, i) => (v > buckets[best] ? i : best), 0);
  const total = buckets.reduce((a, b) => a + b, 0);
  const peakTime = `${String(Math.floor(peak / 6)).padStart(2, "0")}:${String((peak % 6) * 10).padStart(2, "0")}`;
  return (
    <figure className="min-w-0">
      <svg
        viewBox={`0 0 ${BUCKETS_PER_DAY} ${height}`}
        preserveAspectRatio="none"
        className="h-20 w-full text-primary"
        role="img"
        aria-label={`Edits per 10 minutes today: ${total} in all${total ? `, busiest at ${peakTime} with ${buckets[peak]}` : ""}`}
      >
        {marks.map((m) => (
          <rect
            key={m.label}
            x={m.from}
            y={0}
            width={Math.max(1, m.to - m.from + 1)}
            height={height}
            className="fill-destructive/15"
          >
            <title>{m.label}</title>
          </rect>
        ))}
        {buckets.map((v, i) =>
          v > 0 ? (
            <rect
              key={i}
              x={i + 0.1}
              y={height - Math.max(1, (v / max) * height)}
              width={0.8}
              height={Math.max(1, (v / max) * height)}
              className="fill-current"
            />
          ) : null,
        )}
        <line x1={0} x2={BUCKETS_PER_DAY} y1={height - 0.25} y2={height - 0.25} className="stroke-border" strokeWidth={0.5} />
      </svg>
      <div className="relative mt-1 h-4 text-[11px] tabular-nums text-muted-foreground">
        {HOUR_TICKS.map((h) => (
          <span
            key={h}
            className={cn("absolute", h === 0 ? "left-0" : h === 24 ? "right-0" : "-translate-x-1/2")}
            style={h === 0 || h === 24 ? undefined : { left: `${(h / 24) * 100}%` }}
          >
            {String(h).padStart(2, "0")}:00
          </span>
        ))}
      </div>
      <figcaption className="mt-1 text-xs text-muted-foreground">
        Edits per 10 minutes, Bangkok time. Tallest bar {buckets[peak] ?? 0}
        {total ? ` at ${peakTime}` : ""}.
        {marks.length > 0 && " Shaded: " + marks.map((m) => m.label).join(", ") + "."}
      </figcaption>
    </figure>
  );
}

function DbStat({ health }: { health: HealthResult }) {
  if (health.status === "needs_migration") return <Stat label="Database" value="·" detail="needs db push" />;
  if (health.status === "failed") {
    return <Stat label="Database" value="No answer" detail={`after ${(health.readMs / 1000).toFixed(1)}s`} />;
  }
  const h = health.health;
  const state = dbState(h);
  return (
    <Stat
      label="Database"
      value={
        <span className={cn(state.tone === "warn" && "text-destructive")}>
          {h.connections}
          <span className="text-sm font-normal text-muted-foreground"> / {h.maxConnections}</span>
        </span>
      }
      detail={state.tone === "ok" ? `OK · read in ${h.readMs} ms` : state.problems.join(" · ")}
    />
  );
}

export function UsageLiveSection({
  snapshot,
  health,
  zeroToday,
  liveTeams,
}: {
  snapshot: UsageSnapshot | null;
  health: HealthResult;
  zeroToday: number | null;
  liveTeams: number | null;
}) {
  const buckets = snapshot?.live.bucketsToday ?? [];
  const editsToday = buckets.reduce((a, b) => a + b, 0);
  return (
    <DashSection id="usage-live" title="Right now" meta={<span>Students on their own team board</span>}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat
          label="Editing, last 10 min"
          value={snapshot ? snapshot.live.editors10m : "·"}
          detail={snapshot ? `${snapshot.live.teams10m} ${snapshot.live.teams10m === 1 ? "team" : "teams"}` : undefined}
        />
        <Stat label="Edits today" value={snapshot ? editsToday.toLocaleString("en-US") : "·"} />
        <Stat
          label="Teams at zero today"
          value={
            zeroToday === null ? (
              "·"
            ) : (
              <span className={cn(zeroToday >= ZERO_TEAMS_GOAL && "text-destructive")}>
                {zeroToday}
                <span className="text-sm font-normal text-muted-foreground"> / {liveTeams ?? 0}</span>
              </span>
            )
          }
          detail={`goal: under ${ZERO_TEAMS_GOAL} by ${shortDate(HAND_IN_DAY)}`}
        />
        <DbStat health={health} />
      </div>
      <div className="mt-4">
        {snapshot ? (
          <TodayChart buckets={buckets} today={snapshot.today} />
        ) : (
          <QuietNotice>Today&apos;s chart appears once the usage numbers load.</QuietNotice>
        )}
      </div>
    </DashSection>
  );
}
