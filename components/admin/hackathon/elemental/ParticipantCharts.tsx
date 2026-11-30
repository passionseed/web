import type { ReactNode } from "react";

import { shortDate } from "@/lib/hackathon/elemental/bangkok-date";
import {
  HOUR_BLOCKS,
  MIN_N,
  WEEKDAYS,
  type CountBar,
  type DayRow,
  type RateRow,
  type SchoolRowOut,
} from "@/lib/hackathon/elemental/participants";
import { cn } from "@/lib/utils";

/**
 * Charts for /admin/hackathon/participants. Plain HTML and CSS: no chart
 * library and no client code. Every mark has a native hover tooltip (title),
 * and every chart has a table under "Show the numbers" for screen readers
 * and for copying.
 *
 * Colour has one job per chart. Paid vs not paid: amber for paid (the
 * number we chase), neutral grey for the rest. Magnitude (the heatmap): one
 * hue, light to dark.
 */

const PAID = "bg-amber-500";
const UNPAID = "bg-muted-foreground/35";
const pct = (v: number) => `${Math.round(v * 100)}%`;

export function PaidLegend() {
  return (
    <div className="flex items-center gap-4 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className={cn("h-2.5 w-2.5 rounded-sm", PAID)} /> Paid
      </span>
      <span className="flex items-center gap-1.5">
        <span className={cn("h-2.5 w-2.5 rounded-sm", UNPAID)} /> Signed up, not paid yet
      </span>
    </div>
  );
}

/** A table behind a disclosure: the accessible, copyable view of a chart. */
export function NumbersTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-xs">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show the numbers</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              {head.map((h, i) => (
                <th key={h} className={cn("py-1 pr-3 font-normal", i > 0 && "text-right")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-border/50">
                {r.map((c, j) => (
                  <td key={j} className={cn("py-1 pr-3", j > 0 && "text-right")}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function ChartCard({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-md border p-4">
      <h3 className="text-sm font-medium">{title}</h3>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Daily sign-ups: stacked columns, paid at the base.

export function DailyColumns({ days }: { days: DayRow[] }) {
  const max = Math.max(1, ...days.map((d) => d.paid + d.unpaid));
  const labelEvery = days.length > 14 ? Math.ceil(days.length / 7) : 1;
  return (
    <>
      <div className="flex h-40 items-end gap-[2px]" role="img" aria-label="People who signed up each day, paid and not paid">
        {days.map((d) => {
          const total = d.paid + d.unpaid;
          return (
            <div
              key={d.date}
              className="group flex h-full min-w-0 flex-1 flex-col justify-end"
              title={`${shortDate(d.date)}: ${total} signed up, ${d.paid} paid`}
            >
              {total > 0 && (
                <span className="mb-0.5 hidden text-center text-[10px] tabular-nums text-muted-foreground group-hover:block">
                  {total}
                </span>
              )}
              {d.unpaid > 0 && (
                <div
                  className={cn("w-full", UNPAID, d.paid === 0 ? "rounded-t" : "rounded-t mb-[2px]")}
                  style={{ height: `${(d.unpaid / max) * 100}%` }}
                />
              )}
              {d.paid > 0 && (
                <div
                  className={cn("w-full", PAID, d.unpaid === 0 && "rounded-t")}
                  style={{ height: `${(d.paid / max) * 100}%` }}
                />
              )}
              {total === 0 && <div className="h-px w-full bg-border" />}
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-[2px] text-[10px] text-muted-foreground">
        {days.map((d, i) => (
          <span key={d.date} className="min-w-0 flex-1 truncate text-center">
            {i % labelEvery === 0 ? shortDate(d.date) : ""}
          </span>
        ))}
      </div>
      <NumbersTable
        head={["Day", "Signed up", "Paid"]}
        rows={days.map((d) => [shortDate(d.date), d.paid + d.unpaid, d.paid])}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Paid rate by channel: a dot for the rate, a line for its 95% range.

export function RateRanges({ rows, overall }: { rows: RateRow[]; overall: number }) {
  return (
    <>
      <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_4.5rem] items-center gap-3 text-sm">
            <span className={cn("truncate", r.small && "text-muted-foreground")} title={r.label}>
              {r.label}
            </span>
            <div
              className="relative h-5"
              title={`${r.label}: ${r.paid} of ${r.n} paid (${pct(r.rate)}), 95% range ${pct(r.lo)} to ${pct(r.hi)}${r.small ? `. Under ${MIN_N} sign-ups, too few to read` : ""}`}
            >
              <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
              <div
                aria-hidden="true"
                className="absolute inset-y-0 w-px border-l border-dashed border-muted-foreground/60"
                style={{ left: `${overall * 100}%` }}
              />
              <div
                className={cn("absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full", r.small ? "bg-muted-foreground/40" : "bg-amber-500/50")}
                style={{ left: `${r.lo * 100}%`, width: `${Math.max(0.5, (r.hi - r.lo) * 100)}%` }}
              />
              <div
                className={cn(
                  "absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card",
                  r.small ? "bg-muted-foreground" : "bg-amber-500",
                )}
                style={{ left: `${r.rate * 100}%` }}
              />
            </div>
            <span className="text-right tabular-nums">
              {pct(r.rate)} <span className="text-xs text-muted-foreground">n={r.n}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-[minmax(0,9rem)_1fr_4.5rem] gap-3 text-[10px] text-muted-foreground">
        <span />
        <div className="flex justify-between tabular-nums">
          <span>0%</span>
          <span>50%</span>
          <span>100%</span>
        </div>
        <span />
      </div>
      <NumbersTable
        head={["Channel", "Sign-ups", "Paid", "Paid rate", "95% range"]}
        rows={rows.map((r) => [r.label, r.n, r.paid, pct(r.rate), `${pct(r.lo)}–${pct(r.hi)}`])}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Weekday × time of day heatmap, Bangkok time.

export function SignupHeatmap({ heat, max }: { heat: number[][]; max: number }) {
  return (
    <>
      <div className="overflow-x-auto">
        <div className="grid min-w-[22rem] grid-cols-[2.5rem_repeat(8,minmax(0,1fr))] gap-[2px] text-[10px]">
          <span />
          {HOUR_BLOCKS.map((b) => (
            <span key={b} className="pb-1 text-center tabular-nums text-muted-foreground">
              {b}
            </span>
          ))}
          {WEEKDAYS.map((wd, i) => (
            <div key={wd} className="contents">
              <span className="flex items-center text-muted-foreground">{wd}</span>
              {heat[i].map((n, j) => (
                <div
                  key={j}
                  title={`${wd} ${HOUR_BLOCKS[j]}: ${n} sign-up${n === 1 ? "" : "s"}`}
                  className="flex h-8 items-center justify-center rounded-sm tabular-nums"
                  style={{
                    backgroundColor: n
                      ? `rgb(245 158 11 / ${(0.12 + 0.88 * (n / Math.max(1, max))).toFixed(2)})`
                      : "hsl(var(--muted) / 0.5)",
                  }}
                >
                  <span className={cn(n === 0 ? "text-transparent" : n / max > 0.55 ? "text-black" : "text-foreground")}>
                    {n}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <NumbersTable
        head={["Day", ...HOUR_BLOCKS]}
        rows={WEEKDAYS.map((wd, i) => [wd, ...heat[i]])}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Horizontal bars: one series, or paid + not paid stacked.

export function Bars({ rows, tone = "paid" }: { rows: { label: string; n: number }[]; tone?: "paid" | "neutral" }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  const total = rows.reduce((s, r) => s + r.n, 0);
  return (
    <>
      <div className="space-y-1.5">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-sm" title={`${r.label}: ${r.n}`}>
            <span className="truncate text-muted-foreground">{r.label}</span>
            <div className="h-3">
              {r.n > 0 && (
                <div
                  className={cn("h-full rounded-r", tone === "paid" ? PAID : UNPAID)}
                  style={{ width: `${(r.n / max) * 100}%` }}
                />
              )}
            </div>
            <span className="text-right tabular-nums">
              {r.n}{" "}
              <span className="text-xs text-muted-foreground">{total ? pct(r.n / total) : ""}</span>
            </span>
          </div>
        ))}
      </div>
      <NumbersTable head={["Group", "Count", "Share"]} rows={rows.map((r) => [r.label, r.n, total ? pct(r.n / total) : "0%"])} />
    </>
  );
}

export function StackedBars({ rows }: { rows: CountBar[] }) {
  const max = Math.max(1, ...rows.map((r) => r.paid + r.unpaid));
  return (
    <>
      <div className="space-y-1.5">
        {rows.map((r) => {
          const total = r.paid + r.unpaid;
          return (
            <div
              key={r.label}
              className="grid grid-cols-[6.5rem_1fr_5rem] items-center gap-3 text-sm"
              title={`${r.label}: ${total} people, ${r.paid} paid${total ? ` (${pct(r.paid / total)})` : ""}`}
            >
              <span className="truncate text-muted-foreground">{r.label}</span>
              <div className="flex h-3 gap-[2px]">
                {r.paid > 0 && <div className={cn("h-full", PAID, r.unpaid === 0 && "rounded-r")} style={{ width: `${(r.paid / max) * 100}%` }} />}
                {r.unpaid > 0 && <div className={cn("h-full rounded-r", UNPAID)} style={{ width: `${(r.unpaid / max) * 100}%` }} />}
              </div>
              <span className="text-right tabular-nums">
                {total} <span className="text-xs text-muted-foreground">{total ? `${pct(r.paid / total)} paid` : ""}</span>
              </span>
            </div>
          );
        })}
      </div>
      <NumbersTable
        head={["Group", "People", "Paid", "Paid rate"]}
        rows={rows.map((r) => [r.label, r.paid + r.unpaid, r.paid, r.paid + r.unpaid ? pct(r.paid / (r.paid + r.unpaid)) : "–"])}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Schools: ranked bars with paid inside.

export function SchoolTable({ schools }: { schools: SchoolRowOut[] }) {
  const max = Math.max(1, ...schools.map((s) => s.people));
  return (
    <>
      <ol className="space-y-1.5">
        {schools.map((s, i) => (
          <li
            key={s.name}
            className="grid grid-cols-[1.5rem_minmax(0,14rem)_1fr_4rem] items-center gap-3 text-sm"
            title={`${s.name}: ${s.people} people on ${s.signups} sign-up${s.signups === 1 ? "" : "s"}, ${s.paid} paid`}
          >
            <span className="text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
            <span className="truncate">{s.name}</span>
            <div className="flex h-3 gap-[2px]">
              {s.paid > 0 && (
                <div className={cn("h-full", PAID, s.paid === s.people && "rounded-r")} style={{ width: `${(s.paid / max) * 100}%` }} />
              )}
              {s.people > s.paid && (
                <div className={cn("h-full rounded-r", UNPAID)} style={{ width: `${((s.people - s.paid) / max) * 100}%` }} />
              )}
            </div>
            <span className="text-right tabular-nums">
              {s.people} <span className="text-xs text-muted-foreground">{s.paid} paid</span>
            </span>
          </li>
        ))}
      </ol>
      <NumbersTable
        head={["School", "People", "Sign-ups", "Paid"]}
        rows={schools.map((s) => [s.name, s.people, s.signups, s.paid])}
      />
    </>
  );
}
