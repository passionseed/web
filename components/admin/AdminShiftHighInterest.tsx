"use client";

import { useEffect, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ShiftHighInterestRow } from "@/lib/shift/highInterestStore";
import {
  RFW_STATUSES,
  RFW_STATUS_LABELS,
  sourceLabel,
  type RfwApp,
  type RfwFunnelSummary,
  type RfwStatus,
} from "@/lib/shift/rfwFunnel";

/**
 * Staff view of SHIFT High / Request for Winners: the funnel by source on top,
 * then who left their contact, newest first, with a follow-up status per row.
 * A slip from the pay page sets a row to "Slip sent"; staff open the slip,
 * check it against the bank, and set the row to Paid. Paid is what counts.
 */

type Load =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; interest: ShiftHighInterestRow[]; total: number; funnel: RfwFunnelSummary | null };

export function formatSubmittedAt(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function pct(share: number | null): string {
  return share === null ? "" : `${Math.round(share * 100)}%`;
}

/** A short ranked list: label and people, nothing when empty. */
function Ranked({ title, items }: { title: string; items: { label: string; n: number }[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">None yet</p>
      ) : (
        <ul className="mt-1 space-y-0.5 text-sm">
          {items.slice(0, 12).map((item) => (
            <li key={item.label} className="flex justify-between gap-4">
              <span className="truncate">{item.label}</span>
              <span className="tabular-nums text-muted-foreground">{item.n}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The Request for Winners funnel: people per step, then by source, then the details. */
export function RfwFunnelCard({ funnel }: { funnel: RfwFunnelSummary }) {
  const paid = funnel.statuses.find((s) => s.status === "paid")?.count ?? 0;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Funnel since applications opened · {paid} paid · goal 5 by Sat 19 Dec
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Step</TableHead>
              <TableHead className="text-right">People</TableHead>
              <TableHead className="text-right">Of step before</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {funnel.stages.map((s) => (
              <TableRow key={s.key}>
                <TableCell>{s.label}</TableCell>
                <TableCell className="text-right tabular-nums">{s.people}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">{pct(s.fromPrevious)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="overflow-x-auto">
          <h3 className="text-sm font-semibold">By source (latest touch)</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Source</TableHead>
                <TableHead className="text-right">Visitors</TableHead>
                <TableHead className="text-right">Started form</TableHead>
                <TableHead className="text-right">Sign-ups</TableHead>
                <TableHead className="text-right">Paid</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {funnel.bySource.map((s) => (
                <TableRow key={s.source}>
                  <TableCell className="font-medium">{s.source}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.visitors}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.formStarts}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.signups}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.paid}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Ranked title="First source ever" items={funnel.byFirstSource.map((x) => ({ label: x.source, n: x.people }))} />
          <Ranked title="Campaign (utm_campaign)" items={funnel.byCampaign.map((x) => ({ label: x.campaign, n: x.people }))} />
          <Ranked title="Opened inside app" items={funnel.byApp.map((x) => ({ label: x.app, n: x.people }))} />
          <Ranked title="Referring site" items={funnel.byReferrer.map((x) => ({ label: x.ref, n: x.people }))} />
          <Ranked title="Pages seen" items={funnel.pages.map((x) => ({ label: x.page, n: x.people }))} />
          <Ranked title="Sections reached" items={funnel.sections.map((x) => ({ label: x.section, n: x.people }))} />
          <Ranked title="Buttons tapped" items={funnel.ctaClicks.map((x) => ({ label: x.cta, n: x.people }))} />
          <Ranked title="Fields people got wrong" items={funnel.invalidFields.map((x) => ({ label: x.field, n: x.people }))} />
          <Ranked title="Sent to a parent" items={funnel.parentShared.map((x) => ({ label: x.how, n: x.people }))} />
          <Ranked
            title="Sign-ups by status"
            items={funnel.statuses.map((x) => ({ label: RFW_STATUS_LABELS[x.status], n: x.count }))}
          />
        </div>
      </CardContent>
    </Card>
  );
}

/** Where one sign-up came from, as one short line. */
function rowSource(row: ShiftHighInterestRow): string {
  const last = sourceLabel({
    source: row.utm_source ?? undefined,
    app: (row.in_app ?? undefined) as RfwApp | undefined,
    ref: row.referrer_host ?? undefined,
  });
  const extras = [row.utm_medium, row.utm_campaign, row.utm_content].filter(Boolean).join(" / ");
  const first = row.first_utm_source ?? row.first_referrer_host;
  return [last, extras && `(${extras})`, first && first !== last ? `first: ${first}` : ""].filter(Boolean).join(" ");
}

/** Saves on change; the funnel totals catch up on the next load. */
function StatusSelect({ row }: { row: ShiftHighInterestRow }) {
  const [status, setStatus] = useState<RfwStatus>(row.status ?? "new");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (row.status === undefined) {
    return <span className="text-xs text-muted-foreground">Apply the journey migration</span>;
  }

  async function change(next: RfwStatus) {
    const before = status;
    setStatus(next);
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/shift/high-interest", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, status: next }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      setStatus(before);
      setError("Not saved");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <select
        aria-label="Follow-up status"
        className="rounded border bg-background px-2 py-1 text-sm"
        value={status}
        disabled={saving}
        onChange={(e) => void change(e.target.value as RfwStatus)}
      >
        {RFW_STATUSES.map((s) => (
          <option key={s} value={s}>
            {RFW_STATUS_LABELS[s]}
          </option>
        ))}
      </select>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

/** The list itself: total on top, one row per sign-up, in the order given. */
export function ShiftHighInterestTable({ rows, total }: { rows: ShiftHighInterestRow[]; total: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {total} {total === 1 ? "sign-up" : "sign-ups"}
        </CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody has filled in the form yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Submitted</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Full name</TableHead>
                <TableHead>Team</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>LINE ID</TableHead>
                <TableHead>Came from</TableHead>
                <TableHead>Why interested</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {formatSubmittedAt(row.created_at)}
                  </TableCell>
                  <TableCell>
                    <StatusSelect row={row} />
                    {row.slip_path && (
                      <a
                        href={`/api/admin/shift/high-interest/slip?id=${row.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 block whitespace-nowrap text-xs font-medium underline underline-offset-2"
                      >
                        View slip{row.slip_uploaded_at ? ` (${formatSubmittedAt(row.slip_uploaded_at)})` : ""}
                      </a>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{row.full_name}</TableCell>
                  <TableCell>{row.team_name}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    <a href={`tel:${row.phone}`} className="underline underline-offset-2">
                      {row.phone}
                    </a>
                  </TableCell>
                  <TableCell className="text-sm">{row.line_id}</TableCell>
                  <TableCell className="min-w-40 text-sm text-muted-foreground">{rowSource(row)}</TableCell>
                  <TableCell className="min-w-56 max-w-md whitespace-pre-wrap text-sm text-muted-foreground">
                    {row.reason}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function AdminShiftHighInterest() {
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/shift/high-interest")
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
        if (!cancelled) {
          setLoad({ state: "ready", interest: body.interest, total: body.total, funnel: body.funnel ?? null });
        }
      })
      .catch((error: Error) => {
        if (!cancelled) setLoad({ state: "error", message: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (load.state === "loading") return <p className="text-sm text-muted-foreground">Loading sign-ups…</p>;
  if (load.state === "error") {
    return <p className="text-sm text-destructive">Could not load sign-ups: {load.message}</p>;
  }

  return (
    <div className="space-y-4">
      {load.funnel ? (
        <RfwFunnelCard funnel={load.funnel} />
      ) : (
        <p className="text-sm text-muted-foreground">The funnel could not be loaded; the list below is complete.</p>
      )}
      <ShiftHighInterestTable rows={load.interest} total={load.total} />
    </div>
  );
}
