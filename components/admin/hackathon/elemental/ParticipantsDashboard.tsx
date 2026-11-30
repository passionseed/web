"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { X } from "lucide-react";

import { shortDate } from "@/lib/hackathon/elemental/bangkok-date";
import { NEUTRAL, paletteFor, SEQUENTIAL_RGB, SERIES } from "@/lib/hackathon/elemental/participant-colors";
import {
  AGE_GROUPS,
  ageGroup,
  analyzeParticipants,
  bangkokDay,
  crossTab,
  dailyBy,
  filterRows,
  gradeGroup,
  GRADE_ORDER,
  groupOf,
  HOUR_BLOCKS,
  isFiltered,
  keyFindings,
  MIN_N,
  NO_FILTERS,
  schoolKey,
  TOP_SCHOOLS,
  WEEKDAYS,
  type ColorBy,
  type CrossCell,
  type ParticipantAnalysis,
  type ParticipantFilters,
  type ParticipantRow,
  type RangeKey,
  type RateRow,
  type StatusKey,
} from "@/lib/hackathon/elemental/participants";
import { cn } from "@/lib/utils";

import { DashSection, Stat } from "./ProgressMeter";

/**
 * The participants dashboard. One filter row scopes everything below it;
 * clicking any bar, dot, legend item or heatmap cell adds that slice as a
 * filter, and clicking it again removes it. "Colour by" repaints the stacked
 * charts by paid status, tracked link, where they saw the post, or grade.
 * Rows arrive without names or contacts (see lib/supabase/elemental-participants).
 */

type Props = {
  rows: ParticipantRow[];
  nowIso: string;
  target: number;
  closesOn: string;
  paceStart: string;
};

const pct = (v: number) => `${Math.round(v * 100)}%`;

function minutes(m: number | null): string {
  if (m === null) return "–";
  if (m < 1) return "under 1 min";
  if (m < 90) return `${Math.round(m)} min`;
  if (m < 48 * 60) return `${(m / 60).toFixed(1)} h`;
  return `${(m / 1440).toFixed(1)} days`;
}

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

// ---------------------------------------------------------------------------
// One floating tooltip for the whole page, on hover and on keyboard focus.

type TipLine = { color?: string; label: string; value: string; strong?: boolean };
type TipContent = { title: string; lines: TipLine[]; hint?: string };
type TipState = (TipContent & { x: number; y: number }) | null;

const TipContext = createContext<(t: TipState) => void>(() => {});

function useTip(content: TipContent) {
  const set = useContext(TipContext);
  return {
    onPointerMove: (e: React.PointerEvent) => set({ ...content, x: e.clientX, y: e.clientY }),
    onPointerLeave: () => set(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      set({ ...content, x: r.left + r.width / 2, y: r.top });
    },
    onBlur: () => set(null),
  };
}

function Tooltip({ tip }: { tip: TipState }) {
  if (!tip) return null;
  const left = typeof window === "undefined" ? tip.x : Math.min(tip.x + 14, window.innerWidth - 260);
  const top = Math.max(8, tip.y - 12);
  return (
    <div
      role="status"
      className="pointer-events-none fixed z-50 w-max max-w-[240px] -translate-y-full rounded-md border bg-popover px-3 py-2 text-xs shadow-lg"
      style={{ left, top }}
    >
      <div className="mb-1 font-medium text-foreground">{tip.title}</div>
      <ul className="space-y-0.5">
        {tip.lines.map((l) => (
          <li key={l.label} className="flex items-center gap-2">
            {l.color && <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ backgroundColor: l.color }} />}
            <span className={cn("tabular-nums", l.strong ? "font-semibold text-foreground" : "text-foreground")}>{l.value}</span>
            <span className="text-muted-foreground">{l.label}</span>
          </li>
        ))}
      </ul>
      {tip.hint && <div className="mt-1.5 text-[10px] text-muted-foreground">{tip.hint}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small building blocks

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border bg-background/40 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-8 rounded px-2.5 text-xs transition-colors",
            value === o.value ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ChartCard({ title, note, action, children }: { title: string; note?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-md border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-medium">{title}</h3>
          {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
        </div>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function NumbersTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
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

/** Legend: a swatch per group. Clicking one filters to it (except for paid status, which uses the status filter). */
function Legend({
  order,
  color,
  active,
  onPick,
}: {
  order: string[];
  color: Map<string, string>;
  active: string[];
  onPick: (g: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {order.map((g) => {
        const on = active.length === 0 || active.includes(g);
        return (
          <button
            key={g}
            type="button"
            onClick={() => onPick(g)}
            aria-pressed={active.includes(g)}
            className={cn(
              "flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-opacity hover:bg-muted",
              !on && "opacity-40",
              active.includes(g) && "border-foreground/60",
            )}
          >
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color.get(g) }} />
            {g}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Charts

function DailyChart({
  days,
  order,
  color,
  selectedDay,
  onDay,
}: {
  days: ReturnType<typeof dailyBy>;
  order: string[];
  color: Map<string, string>;
  selectedDay: string | null;
  onDay: (d: string) => void;
}) {
  const max = Math.max(1, ...days.map((d) => d.total));
  const labelEvery = days.length > 14 ? Math.ceil(days.length / 7) : 1;
  return (
    <>
      <div className="relative">
        {[0.5, 1].map((f) => (
          <div key={f} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/60" style={{ bottom: `${f * 100}%` }}>
            <span className="absolute -top-2 right-0 bg-card pl-1 text-[10px] tabular-nums text-muted-foreground">{Math.round(max * f)}</span>
          </div>
        ))}
        <div className="flex h-48 items-end gap-1 pr-6">
          {days.map((d) => (
            <DayColumn key={d.date} d={d} max={max} order={order} color={color} selected={selectedDay} onDay={onDay} />
          ))}
        </div>
      </div>
      <div className="mt-1 flex gap-1 pr-6 text-[10px] text-muted-foreground">
        {days.map((d, i) => (
          <span key={d.date} className="min-w-0 flex-1 truncate text-center">
            {i % labelEvery === 0 ? shortDate(d.date) : ""}
          </span>
        ))}
      </div>
      <NumbersTable
        head={["Day", "People", ...order]}
        rows={days.map((d) => [shortDate(d.date), d.total, ...order.map((g) => d.parts[g] ?? 0)])}
      />
    </>
  );
}

function DayColumn({
  d,
  max,
  order,
  color,
  selected,
  onDay,
}: {
  d: ReturnType<typeof dailyBy>[number];
  max: number;
  order: string[];
  color: Map<string, string>;
  selected: string | null;
  onDay: (d: string) => void;
}) {
  const tip = useTip({
    title: `${shortDate(d.date)} · ${d.total} people`,
    lines: order.filter((g) => d.parts[g]).map((g) => ({ color: color.get(g), label: g, value: String(d.parts[g]) })),
    hint: selected === d.date ? "Click to clear this day" : "Click to filter to this day",
  });
  const segs = order.filter((g) => d.parts[g]);
  return (
    <button
      type="button"
      {...tip}
      onClick={() => onDay(d.date)}
      aria-label={`${shortDate(d.date)}: ${d.total} people`}
      className={cn(
        "group flex h-full min-w-0 flex-1 flex-col-reverse rounded-t outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring",
        selected && selected !== d.date && "opacity-35",
      )}
    >
      {d.total === 0 ? (
        <div className="h-px w-full bg-border" />
      ) : (
        segs.map((g, i) => (
          <div
            key={g}
            className={cn("w-full transition-[height,filter] duration-300 group-hover:brightness-125", i === segs.length - 1 && "rounded-t", i > 0 && "mb-[2px]")}
            style={{ height: `${(d.parts[g] / max) * 100}%`, backgroundColor: color.get(g) }}
          />
        ))
      )}
    </button>
  );
}

function RateChart({
  rows,
  overall,
  color,
  active,
  onPick,
}: {
  rows: RateRow[];
  overall: number;
  color: Map<string, string>;
  active: string[];
  onPick: (g: string) => void;
}) {
  return (
    <>
      <div className="space-y-1">
        {rows.map((r) => (
          <RateLine key={r.label} r={r} overall={overall} c={r.small ? NEUTRAL : color.get(r.label) ?? NEUTRAL} active={active} onPick={onPick} />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-[minmax(0,9rem)_1fr_5rem] gap-3 text-[10px] text-muted-foreground">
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

function RateLine({
  r,
  overall,
  c,
  active,
  onPick,
}: {
  r: RateRow;
  overall: number;
  c: string;
  active: string[];
  onPick: (g: string) => void;
}) {
  const tip = useTip({
    title: r.label,
    lines: [
      { label: "paid", value: pct(r.rate), strong: true, color: c },
      { label: "95% range", value: `${pct(r.lo)}–${pct(r.hi)}` },
      { label: "sign-ups paid", value: `${r.paid} of ${r.n}` },
    ],
    hint: r.small ? `Under ${MIN_N} sign-ups: too few to read. Click to filter.` : "Click to filter the page to this channel",
  });
  const dim = active.length > 0 && !active.includes(r.label);
  return (
    <button
      type="button"
      {...tip}
      onClick={() => onPick(r.label)}
      aria-pressed={active.includes(r.label)}
      className={cn(
        "grid w-full grid-cols-[minmax(0,9rem)_1fr_5rem] items-center gap-3 rounded px-1 py-1 text-left text-sm outline-none transition-opacity hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
        dim && "opacity-35",
        active.includes(r.label) && "bg-muted/60",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c }} />
        <span className={cn("truncate", r.small && "text-muted-foreground")}>{r.label}</span>
      </span>
      <span className="relative h-6">
        <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
        <span aria-hidden="true" className="absolute inset-y-0 border-l border-dashed border-muted-foreground/60" style={{ left: `${overall * 100}%` }} />
        <span
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full transition-all duration-300"
          style={{ left: `${r.lo * 100}%`, width: `${Math.max(0.5, (r.hi - r.lo) * 100)}%`, backgroundColor: c, opacity: 0.45 }}
        />
        <span
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card transition-all duration-300"
          style={{ left: `${r.rate * 100}%`, backgroundColor: c }}
        />
      </span>
      <span className="text-right tabular-nums">
        {pct(r.rate)} <span className="text-xs text-muted-foreground">n={r.n}</span>
      </span>
    </button>
  );
}

function Heatmap({
  heat,
  max,
  slot,
  onSlot,
}: {
  heat: number[][];
  max: number;
  slot: ParticipantFilters["slot"];
  onSlot: (s: { weekday: number; block: number }) => void;
}) {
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
                <HeatCell
                  key={j}
                  n={n}
                  max={max}
                  label={`${wd} ${HOUR_BLOCKS[j]}`}
                  selected={slot?.weekday === i && slot?.block === j}
                  dim={slot !== null && !(slot.weekday === i && slot.block === j)}
                  onClick={() => onSlot({ weekday: i, block: j })}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
        <span>Fewer</span>
        <span
          className="h-2 w-28 rounded-full"
          style={{ background: `linear-gradient(to right, rgb(${SEQUENTIAL_RGB} / 0.12), rgb(${SEQUENTIAL_RGB} / 1))` }}
        />
        <span>More</span>
      </div>
      <NumbersTable head={["Day", ...HOUR_BLOCKS]} rows={WEEKDAYS.map((wd, i) => [wd, ...heat[i]])} />
    </>
  );
}

function HeatCell({
  n,
  max,
  label,
  selected,
  dim,
  onClick,
}: {
  n: number;
  max: number;
  label: string;
  selected: boolean;
  dim: boolean;
  onClick: () => void;
}) {
  const tip = useTip({
    title: label,
    lines: [{ label: n === 1 ? "sign-up" : "sign-ups", value: String(n), strong: true }],
    hint: selected ? "Click to clear" : "Click to filter to this time",
  });
  const t = n / Math.max(1, max);
  return (
    <button
      type="button"
      {...tip}
      onClick={onClick}
      aria-label={`${label}: ${n}`}
      className={cn(
        "flex h-9 items-center justify-center rounded-sm tabular-nums outline-none transition-all hover:ring-2 hover:ring-foreground/50 focus-visible:ring-2 focus-visible:ring-ring",
        selected && "ring-2 ring-foreground",
        dim && "opacity-40",
      )}
      style={{ backgroundColor: n ? `rgb(${SEQUENTIAL_RGB} / ${(0.12 + 0.88 * t).toFixed(2)})` : "hsl(var(--muted) / 0.5)" }}
    >
      <span className={cn(n === 0 ? "text-transparent" : t > 0.55 ? "font-medium text-white" : "text-foreground")}>{n}</span>
    </button>
  );
}

/** Horizontal stacked bars by the colour-by dimension. Click a row to filter. */
function StackRows({
  rows,
  order,
  color,
  active,
  onPick,
  labelWidth = "6.5rem",
  rank = false,
}: {
  rows: { key: string; label: string; cell: CrossCell }[];
  order: string[];
  color: Map<string, string>;
  active: string[];
  onPick: (key: string) => void;
  labelWidth?: string;
  rank?: boolean;
}) {
  const max = Math.max(1, ...rows.map((r) => r.cell.total));
  return (
    <>
      <div className="space-y-0.5">
        {rows.map((r, i) => (
          <StackRow
            key={r.key}
            r={r}
            i={rank ? i + 1 : null}
            max={max}
            order={order}
            color={color}
            active={active}
            onPick={onPick}
            labelWidth={labelWidth}
          />
        ))}
      </div>
      <NumbersTable
        head={["Group", "People", "Paid", ...order]}
        rows={rows.map((r) => [r.label, r.cell.total, r.cell.paid, ...order.map((g) => r.cell.parts[g] ?? 0)])}
      />
    </>
  );
}

function StackRow({
  r,
  i,
  max,
  order,
  color,
  active,
  onPick,
  labelWidth,
}: {
  r: { key: string; label: string; cell: CrossCell };
  i: number | null;
  max: number;
  order: string[];
  color: Map<string, string>;
  active: string[];
  onPick: (key: string) => void;
  labelWidth: string;
}) {
  const segs = order.filter((g) => r.cell.parts[g]);
  const tip = useTip({
    title: `${r.label} · ${r.cell.total} ${r.cell.total === 1 ? "person" : "people"}`,
    lines: [
      ...segs.map((g) => ({ color: color.get(g), label: g, value: String(r.cell.parts[g]) })),
      { label: "paid", value: `${r.cell.paid} (${pct(r.cell.paid / Math.max(1, r.cell.total))})` },
    ],
    hint: active.includes(r.key) ? "Click to clear" : "Click to filter the page",
  });
  const dim = active.length > 0 && !active.includes(r.key);
  return (
    <button
      type="button"
      {...tip}
      onClick={() => onPick(r.key)}
      aria-pressed={active.includes(r.key)}
      className={cn(
        "group grid w-full items-center gap-3 rounded px-1 py-1 text-left text-sm outline-none transition-opacity hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
        dim && "opacity-35",
        active.includes(r.key) && "bg-muted/60",
      )}
      style={{ gridTemplateColumns: `${i !== null ? "1.25rem " : ""}minmax(0,${labelWidth}) 1fr 5.5rem` }}
    >
      {i !== null && <span className="text-right text-xs tabular-nums text-muted-foreground">{i}</span>}
      <span className="truncate text-muted-foreground group-hover:text-foreground">{r.label}</span>
      <span className="flex h-3.5 gap-[2px]">
        {segs.map((g, k) => (
          <span
            key={g}
            className={cn("h-full transition-[width] duration-300 group-hover:brightness-125", k === segs.length - 1 && "rounded-r")}
            style={{ width: `${(r.cell.parts[g] / max) * 100}%`, backgroundColor: color.get(g) }}
          />
        ))}
      </span>
      <span className="text-right tabular-nums">
        {r.cell.total} <span className="text-xs text-muted-foreground">{pct(r.cell.paid / Math.max(1, r.cell.total))} paid</span>
      </span>
    </button>
  );
}

/** Plain bars for one measure (waits, team sizes). */
function Bars({ rows, color, unit }: { rows: { label: string; n: number }[]; color: string; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  const total = rows.reduce((s, r) => s + r.n, 0);
  return (
    <>
      <div className="space-y-0.5">
        {rows.map((r) => (
          <BarRow key={r.label} r={r} max={max} total={total} color={color} unit={unit} />
        ))}
      </div>
      <NumbersTable head={["Group", "Count", "Share"]} rows={rows.map((r) => [r.label, r.n, total ? pct(r.n / total) : "0%"])} />
    </>
  );
}

function BarRow({ r, max, total, color, unit }: { r: { label: string; n: number }; max: number; total: number; color: string; unit: string }) {
  const tip = useTip({
    title: r.label,
    lines: [
      { label: unit, value: String(r.n), strong: true, color },
      { label: "of all", value: total ? pct(r.n / total) : "0%" },
    ],
  });
  return (
    <div {...tip} tabIndex={0} className="group grid grid-cols-[6.5rem_1fr_4rem] items-center gap-3 rounded px-1 py-1 text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
      <span className="truncate text-muted-foreground">{r.label}</span>
      <span className="h-3.5">
        {r.n > 0 && (
          <span
            className="block h-full rounded-r transition-[width] duration-300 group-hover:brightness-125"
            style={{ width: `${(r.n / max) * 100}%`, backgroundColor: color }}
          />
        )}
      </span>
      <span className="text-right tabular-nums">
        {r.n} <span className="text-xs text-muted-foreground">{total ? pct(r.n / total) : ""}</span>
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The dashboard

const RANGE_OPTIONS: { value: RangeKey; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "7d", label: "Last 7 days" },
  { value: "3d", label: "Last 3 days" },
  { value: "1d", label: "Today" },
];
const STATUS_OPTIONS: { value: StatusKey; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Not paid" },
];
const COLOR_OPTIONS: { value: ColorBy; label: string }[] = [
  { value: "status", label: "Paid or not" },
  { value: "link", label: "Tracked link" },
  { value: "heard", label: "Saw the post on" },
  { value: "grade", label: "Grade" },
];

export function ParticipantsDashboard({ rows, nowIso, target, closesOn, paceStart }: Props) {
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const [f, setF] = useState<ParticipantFilters>(NO_FILTERS);
  const [by, setBy] = useState<ColorBy>("link");
  const [tip, setTip] = useState<TipState>(null);
  const setTipStable = useCallback((t: TipState) => setTip(t), []);

  const live = useMemo(() => rows.filter((r) => r.status !== "cancelled"), [rows]);
  const opts = useMemo(() => ({ now, closesOn, paceStart }), [now, closesOn, paceStart]);
  const all = useMemo(() => analyzeParticipants(live, opts), [live, opts]);
  const findings = useMemo(() => keyFindings(all, target), [all, target]);
  const shown = useMemo(() => filterRows(live, f, now), [live, f, now]);
  const a: ParticipantAnalysis = useMemo(() => analyzeParticipants(shown, opts), [shown, opts]);

  // Palettes from every sign-up, so a filter never repaints a group.
  const palettes = useMemo(() => {
    const groups = (dim: ColorBy) => new Set(live.flatMap((r) => r.members.map((m) => groupOf(dim, r, m))));
    return {
      status: paletteFor("status", groups("status")),
      link: paletteFor("link", groups("link")),
      heard: paletteFor("heard", groups("heard")),
      grade: paletteFor("grade", groups("grade")),
    };
  }, [live]);
  const pal = palettes[by];

  const days = useMemo(() => {
    const from = all.daily[0]?.date ?? paceStart;
    return dailyBy(shown, by, { from, to: bangkokDay(nowIso) });
  }, [shown, by, all.daily, paceStart, nowIso]);

  const ageRows = useMemo(() => {
    const t = crossTab(shown, (_r, m) => ageGroup(m.age), by);
    return AGE_GROUPS.filter((g) => t.has(g)).map((g) => ({ key: g, label: g, cell: t.get(g)! }));
  }, [shown, by]);
  const gradeRows = useMemo(() => {
    const t = crossTab(shown, (_r, m) => gradeGroup(m.grade), by);
    return [...t.keys()]
      .sort((x, y) => GRADE_ORDER.indexOf(x) - GRADE_ORDER.indexOf(y))
      .map((g) => ({ key: g, label: g, cell: t.get(g)! }));
  }, [shown, by]);
  const schoolRows = useMemo(() => {
    const names = new Map(a.topSchools.map((s) => [schoolKey(s.name), s.name]));
    const t = crossTab(shown, (_r, m) => {
      const k = schoolKey(m.school);
      return names.has(k) ? k : null;
    }, by);
    return a.topSchools.map((s) => ({ key: schoolKey(s.name), label: s.name, cell: t.get(schoolKey(s.name)) ?? { total: 0, paid: 0, parts: {} } }));
  }, [shown, by, a.topSchools]);

  // Click handlers: each toggles its slice.
  const set = (patch: Partial<ParticipantFilters>) => setF((cur) => ({ ...cur, ...patch }));
  const pickLegend = (g: string) => {
    if (by === "status") set({ status: f.status === (g === "Paid" ? "paid" : "unpaid") ? "all" : g === "Paid" ? "paid" : "unpaid" });
    else if (by === "link") set({ links: toggle(f.links, g) });
    else if (by === "heard") set({ heard: toggle(f.heard, g) });
    else set({ grades: toggle(f.grades, g) });
  };
  const legendActive =
    by === "status" ? (f.status === "paid" ? ["Paid"] : f.status === "unpaid" ? ["Not paid yet"] : []) : by === "link" ? f.links : by === "heard" ? f.heard : f.grades;

  const schoolName = f.school ? schoolRows.find((s) => s.key === f.school)?.label ?? all.topSchools.find((s) => schoolKey(s.name) === f.school)?.name ?? "school" : null;
  const chips: { label: string; clear: () => void }[] = [
    ...f.links.map((l) => ({ label: `Link: ${l}`, clear: () => set({ links: f.links.filter((x) => x !== l) }) })),
    ...f.heard.map((l) => ({ label: `Saw it on: ${l}`, clear: () => set({ heard: f.heard.filter((x) => x !== l) }) })),
    ...f.grades.map((l) => ({ label: `Grade: ${l}`, clear: () => set({ grades: f.grades.filter((x) => x !== l) }) })),
    ...f.ages.map((l) => ({ label: `Age: ${l}`, clear: () => set({ ages: f.ages.filter((x) => x !== l) }) })),
    ...(f.school ? [{ label: `School: ${schoolName}`, clear: () => set({ school: null }) }] : []),
    ...(f.day ? [{ label: `Day: ${shortDate(f.day)}`, clear: () => set({ day: null }) }] : []),
    ...(f.slot ? [{ label: `Time: ${WEEKDAYS[f.slot.weekday]} ${HOUR_BLOCKS[f.slot.block]}`, clear: () => set({ slot: null }) }] : []),
  ];

  const filtered = isFiltered(f);
  const staleUnpaid = a.unpaidAge.slice(3).reduce((n, b) => n + b.n, 0);

  return (
    <TipContext.Provider value={setTipStable}>
      <div className="min-w-0 space-y-4">
        {/* Filter row: scopes everything below it. */}
        <div className="sticky top-0 z-20 -mx-1 space-y-2 rounded-lg border bg-card/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="Date range" value={f.range} options={RANGE_OPTIONS} onChange={(v) => set({ range: v })} />
            <Segmented label="Paid status" value={f.status} options={STATUS_OPTIONS} onChange={(v) => set({ status: v })} />
            <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
              Colour by
              <Segmented label="Colour by" value={by} options={COLOR_OPTIONS} onChange={setBy} />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="tabular-nums text-muted-foreground">
              Showing <span className="font-medium text-foreground">{a.people}</span> of {all.people} people
            </span>
            {chips.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={c.clear}
                className="flex min-h-7 items-center gap-1 rounded-full border border-foreground/30 bg-muted/50 px-2.5 hover:bg-muted"
              >
                {c.label}
                <X className="h-3 w-3" aria-label="Remove filter" />
              </button>
            ))}
            {filtered && (
              <button type="button" onClick={() => setF(NO_FILTERS)} className="text-muted-foreground underline underline-offset-2 hover:text-foreground">
                Clear all
              </button>
            )}
            {!filtered && <span className="text-muted-foreground">Click any bar, dot, cell or legend item to filter.</span>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="People signed up" value={a.people} detail={`${a.signups} sign-ups`} />
          <Stat label="Paid people" value={a.paidPeople} detail={filtered ? `of ${all.paidPeople} in all` : `${pct(a.paidPeople / target)} of ${target}`} />
          <Stat label="Sign-ups that paid" value={pct(a.paidRate.rate)} detail={`95% range ${pct(a.paidRate.lo)}–${pct(a.paidRate.hi)}`} />
          <Stat
            label="Median time to pay"
            value={minutes(a.medianMinutesToPay)}
            detail={a.paidWithinHourShare === null ? undefined : `${pct(a.paidWithinHourShare)} pay within an hour`}
          />
          <Stat label="Schools" value={a.schools} detail={`${a.clusterSchools} sent 3 or more people`} />
          <Stat label="Came back from The Next Decade" value={a.returningPeople} detail="same email as a 2026 sign-up" />
        </div>

        {findings.length > 0 && (
          <DashSection id="findings" title="What the data says" meta="Uses every sign-up, not the filters">
            <ol className="list-decimal space-y-1.5 pl-5 text-sm marker:text-muted-foreground">
              {findings.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </DashSection>
        )}

        <DashSection
          id="momentum"
          title="Momentum"
          meta={
            all.runRate ? (
              <span className="tabular-nums">
                Last 7 days: {all.runRate.perDay.toFixed(1)} paid a day → about{" "}
                <span className="font-medium text-foreground">{all.runRate.projectedPaid}</span> paid by {shortDate(closesOn)} (target {target})
              </span>
            ) : null
          }
        >
          <ChartCard
            title="People who signed up each day"
            note="Click a day to filter to it."
            action={<Legend order={pal.order} color={pal.color} active={legendActive} onPick={pickLegend} />}
          >
            <DailyChart days={days} order={pal.order} color={pal.color} selectedDay={f.day} onDay={(d) => set({ day: f.day === d ? null : d })} />
          </ChartCard>
        </DashSection>

        <DashSection id="channels" title="Which channel brings people who pay">
          {all.channelRead && !filtered && <p className="mb-3 rounded-md bg-muted/40 px-3 py-2 text-sm">{all.channelRead}</p>}
          <div className="grid gap-4 xl:grid-cols-2">
            <ChartCard title="By tracked link (?src=)" note="Dot: share of sign-ups that paid. Bar: 95% range. Dashed: overall. Grey: under 10 sign-ups.">
              <RateChart rows={a.links} overall={a.paidRate.rate} color={palettes.link.color} active={f.links} onPick={(g) => set({ links: toggle(f.links, g) })} />
            </ChartCard>
            <ChartCard title="By where they say they saw the post" note="Their own answer on the form, one per sign-up.">
              <RateChart rows={a.heard} overall={a.paidRate.rate} color={palettes.heard.color} active={f.heard} onPick={(g) => set({ heard: toggle(f.heard, g) })} />
            </ChartCard>
          </div>
        </DashSection>

        <DashSection
          id="timing"
          title="When they sign up, and how fast they pay"
          meta={a.busiest ? `Busiest: ${a.busiest.weekday} ${a.busiest.block} (${a.busiest.n} sign-ups)` : undefined}
        >
          <div className="grid gap-4 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <ChartCard title="Sign-ups by weekday and time of day" note="Bangkok time. Click a cell to filter to it.">
                <Heatmap
                  heat={a.heat}
                  max={a.heatMax}
                  slot={f.slot}
                  onSlot={(s) => set({ slot: f.slot && f.slot.weekday === s.weekday && f.slot.block === s.block ? null : s })}
                />
              </ChartCard>
            </div>
            <div className="space-y-4">
              <ChartCard title="Time from sign-up to paid" note={`${a.paidSignups} paid sign-ups`}>
                <Bars rows={a.timeToPay} color={SERIES[0]} unit="paid sign-ups" />
              </ChartCard>
              <ChartCard title="Unpaid: how long they've waited" note={`${staleUnpaid} waiting 6 hours or more: chase these`}>
                <Bars rows={a.unpaidAge} color={SERIES[1]} unit="unpaid sign-ups" />
              </ChartCard>
            </div>
          </div>
        </DashSection>

        <DashSection id="who" title="Who they are">
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Age" note="Each person. Click to filter.">
              <StackRows rows={ageRows} order={pal.order} color={pal.color} active={f.ages} onPick={(g) => set({ ages: toggle(f.ages, g) })} />
            </ChartCard>
            <ChartCard title="Grade" note="“Not asked yet”: signed up before the grade question. Click to filter.">
              <StackRows rows={gradeRows} order={pal.order} color={pal.color} active={f.grades} onPick={(g) => set({ grades: toggle(f.grades, g) })} />
            </ChartCard>
          </div>
        </DashSection>

        <DashSection
          id="schools"
          title="Schools"
          meta={`Top ${Math.min(TOP_SCHOOLS, a.schools)} hold ${pct(a.topSchoolsShare)} of people · ${a.singlePersonSchools} schools sent 1 person`}
        >
          <ChartCard
            title={`Top ${Math.min(TOP_SCHOOLS, a.schools)} schools by people`}
            note="Typed by students; spellings merged on a best-effort basis. 3 or more people = a partner lead. Click a school to filter."
          >
            <StackRows
              rows={schoolRows}
              order={pal.order}
              color={pal.color}
              active={f.school ? [f.school] : []}
              onPick={(k) => set({ school: f.school === k ? null : k })}
              labelWidth="15rem"
              rank
            />
          </ChartCard>
        </DashSection>

        <DashSection
          id="teams"
          title="How they come: teams"
          meta={`${a.teams} teams · ${a.soloNoTeam} people with no team · ${a.wantsMatching} asked to be matched · ${a.buddyPasses} buddy passes`}
        >
          <ChartCard title="Teams by how many people are in them" note="A team needs 2 to 5 people, so a team of 1 is still waiting for teammates.">
            <Bars
              rows={a.teamSizes.map((t) => ({ label: t.label === "1" ? "1, waiting" : `${t.label} people`, n: t.n }))}
              color={SERIES[2]}
              unit="teams"
            />
          </ChartCard>
        </DashSection>
      </div>
      <Tooltip tip={tip} />
    </TipContext.Provider>
  );
}
