"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";

import { toggleGuestCheckedIn } from "@/app/admin/hackathon/guests/actions";
import {
  filterGuests,
  GUEST_TYPE_LABELS,
  headCount,
  summarizeGuests,
  tagTypeFor,
  type GuestRow,
} from "@/lib/hackathon/elemental/demo-day-guests";

export const GUEST_EXPORT_HREF = "/api/admin/hackathon/guests/export";

/** Counts, search, the day-of check-in tick and the name-tag CSV for the Demo Day guest list. */
export function GuestList({ rows }: { rows: GuestRow[] }) {
  const [query, setQuery] = useState("");
  const [failedId, setFailedId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [shown, setChecked] = useOptimistic(rows, (current, change: { id: string; checkedIn: boolean }) =>
    current.map((r) => (r.id === change.id ? { ...r, checkedInAt: change.checkedIn ? new Date().toISOString() : null } : r))
  );
  const summary = useMemo(() => summarizeGuests(shown), [shown]);
  const visible = useMemo(() => filterGuests(shown, query), [shown, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <div>
            <dt className="text-muted-foreground">Sign-ups</dt>
            <dd className="text-xl font-medium tabular-nums">{summary.signUps}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">People (heads)</dt>
            <dd className="text-xl font-medium tabular-nums">{summary.heads}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Checked in</dt>
            <dd className="text-xl font-medium tabular-nums">
              {summary.checkedIn}/{summary.signUps}
            </dd>
          </div>
        </dl>
        <a
          href={GUEST_EXPORT_HREF}
          className="inline-flex min-h-11 items-center rounded-md border border-border px-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Export name-tag CSV
        </a>
      </div>

      {summary.byType.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-sm" aria-label="Guests by type">
          {summary.byType.map((t) => (
            <li key={t.type} className="rounded-md border border-border px-3 py-1.5">
              {GUEST_TYPE_LABELS[t.type].en}: <span className="tabular-nums">{t.heads}</span>
              <span className="text-muted-foreground"> ({t.signUps} sign-up{t.signUps === 1 ? "" : "s"})</span>
            </li>
          ))}
        </ul>
      )}

      <div>
        <label htmlFor="guest-search" className="sr-only">
          Search guests
        </label>
        <input
          id="guest-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, organisation, email or phone"
          className="h-11 w-full rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-md"
        />
      </div>

      {visible.length === 0 ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          {rows.length === 0 ? "No sign-ups yet." : "No one matches that search."}
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {visible.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 p-3">
              <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={Boolean(r.checkedInAt)}
                  aria-label={`Checked in: ${r.name}`}
                  onChange={(e) => {
                    const checkedIn = e.target.checked;
                    startTransition(async () => {
                      setChecked({ id: r.id, checkedIn });
                      const result = await toggleGuestCheckedIn(r.id, checkedIn);
                      setFailedId(result.ok ? null : r.id);
                    });
                  }}
                />
              </label>
              <div className="min-w-0 flex-1 space-y-1 text-sm">
                <p className="font-medium">
                  {r.name}
                  {r.organisation ? <span className="font-normal text-muted-foreground"> · {r.organisation}</span> : null}
                </p>
                <p className="text-muted-foreground">
                  {GUEST_TYPE_LABELS[r.guestType].en} · tag: {tagTypeFor(r.guestType)} · {headCount(r)} {headCount(r) === 1 ? "person" : "people"}
                  {r.photoOk ? "" : " · no-photo sticker"}
                </p>
                <p className="break-words text-muted-foreground">{[r.email, r.phone].filter(Boolean).join(" · ")}</p>
                {r.companions.length > 0 && <p className="break-words">With: {r.companions.join(", ")}</p>}
                {failedId === r.id && (
                  <p role="alert" className="text-destructive">
                    Couldn&apos;t save the check-in for {r.name}. Tick again to retry.
                  </p>
                )}
                {r.wish && <p className="break-words italic text-muted-foreground">&ldquo;{r.wish}&rdquo;</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
