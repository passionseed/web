"use client";

import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { OwnerAdminRow } from "@/lib/hackathon/elemental/owner-admin";
import { cn } from "@/lib/utils";

type Filter = "all" | "judges" | "mentors" | "approval" | "noclip";

const FILTERS: { key: Filter; label: string; test: (r: OwnerAdminRow) => boolean }[] = [
  { key: "all", label: "All", test: () => true },
  { key: "judges", label: "ผู้ตัดสิน (judges)", test: (r) => Boolean(r.roles?.judge) },
  { key: "mentors", label: "Mentors", test: (r) => Boolean(r.roles?.mentor) },
  {
    key: "approval",
    label: "Needs approval",
    test: (r) => Boolean(r.roles?.mentor && r.mentor && !r.mentor.approved) || !r.uploadsApproved,
  },
  { key: "noclip", label: "Clip not in", test: (r) => Boolean(r.roles?.clip && r.videos === 0) },
];

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

function yes(on: boolean | undefined, label = "yes") {
  return on ? <span className="font-medium text-foreground">{label}</span> : <span className="text-muted-foreground">no</span>;
}

function ClipCell({ row }: { row: OwnerAdminRow }) {
  if (!row.roles?.clip) return <span className="text-muted-foreground">not chosen</span>;
  if (row.videos === 0) return <span className="text-destructive">not yet</span>;
  return <span className="font-medium">sent ({row.videos})</span>;
}

/** The owner list with filters, and Approve buttons for mentors and self-registered orgs waiting on the team. */
export function OwnersTable({ rows }: { rows: OwnerAdminRow[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [approved, setApproved] = useState<Set<string>>(new Set());
  const [approvedOrgs, setApprovedOrgs] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const active = FILTERS.find((f) => f.key === filter)!;
  const shown = rows.filter(active.test);
  const judges = rows.filter((r) => r.roles?.judge);

  async function approveUploads(org: string) {
    setError(null);
    setBusy(`org:${org}`);
    try {
      const res = await fetch(`/api/admin/hackathon/owners/${encodeURIComponent(org)}/approve`, { method: "POST" });
      if (!res.ok) throw new Error(`Approve uploads failed (${res.status})`);
      setApprovedOrgs((s) => new Set(s).add(org));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approve uploads failed");
    } finally {
      setBusy(null);
    }
  }

  async function approve(id: string) {
    setError(null);
    setBusy(id);
    try {
      const res = await fetch(`/api/admin/hackathon/mentors/${id}/approve`, { method: "POST" });
      if (!res.ok) throw new Error(`Approve failed (${res.status})`);
      setApproved((s) => new Set(s).add(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approve failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4 text-sm">
        <p className="font-medium">
          {rows.length} owners · {judges.length} judging · {judges.filter((r) => r.roles?.demoDay).length} at Demo Day ·{" "}
          {rows.filter((r) => r.roles?.mentor).length} mentoring · {rows.filter(FILTERS[3].test).length} waiting for approval
        </p>
        <p className="mt-1 text-muted-foreground">
          Owners with the mentor role pick one group Q&amp;A (no bookable hours since 1 Dec): add each one&apos;s host and Meet link on the Q&amp;A page.
          A self-registered org can&apos;t upload files (the bucket is public), and students don&apos;t see its Q&amp;A, until you approve it. Owner page:
          /hackathon/elemental/owner ·{" "}
          <Link className="underline underline-offset-4" href="/admin/hackathon/owners/qa">
            Owner Q&amp;A sessions
          </Link>{" "}
          ·{" "}
          <Link className="underline underline-offset-4" href="/admin/hackathon/owners/digests">
            Team digests to owners
          </Link>
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter owners">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={cn(
              "inline-flex min-h-11 items-center rounded-md border px-3 text-sm",
              filter === f.key ? "border-primary bg-primary/10 font-medium" : "border-border text-muted-foreground hover:bg-muted"
            )}
          >
            {f.label} ({rows.filter(f.test).length})
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[960px] text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Org</th>
              <th className="p-3">Contact</th>
              <th className="p-3">Clip</th>
              <th className="p-3">Judge</th>
              <th className="p-3">Mentor</th>
              <th className="p-3">Open slots</th>
              <th className="p-3">Bookings</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const isApproved = r.mentor ? r.mentor.approved || approved.has(r.mentor.id) : false;
              const uploadsApproved = r.uploadsApproved || approvedOrgs.has(r.org);
              return (
                <tr key={r.org} className="border-t align-top">
                  <td className="p-3">
                    <p className="font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.element ?? (r.mentorOnly ? "mentor only" : "no element")} · {r.org}
                    </p>
                    <div className="mt-1 flex gap-1">
                      {r.selfRegistered && <Badge variant="outline">self-registered</Badge>}
                      {!uploadsApproved && <Badge variant="destructive">uploads waiting for approval</Badge>}
                      {!r.roles && <Badge variant="outline">no choices yet</Badge>}
                    </div>
                  </td>
                  <td className="p-3">
                    <p>{r.contactName ?? "-"}</p>
                    {r.contactTitle && <p className="text-xs text-muted-foreground">{r.contactTitle}</p>}
                    {r.email && <p className="text-xs text-muted-foreground">{r.email}</p>}
                    {r.pendingEmail && <p className="text-xs text-muted-foreground">{r.pendingEmail} (waiting for its link)</p>}
                    {r.confirmedAt && <p className="text-xs text-muted-foreground">saved {when(r.confirmedAt)}</p>}
                  </td>
                  <td className="p-3">
                    <ClipCell row={r} />
                    {r.uploads > r.videos && <p className="text-xs text-muted-foreground">{r.uploads - r.videos} other files</p>}
                  </td>
                  <td className="p-3">
                    {yes(r.roles?.judge)}
                    {r.roles?.judge && <p className="text-xs">{r.roles.demoDay ? "+ Demo Day" : "online only"}</p>}
                  </td>
                  <td className="p-3">
                    {yes(r.roles?.mentor)}
                    {r.roles?.mentor && (
                      <p className="text-xs text-muted-foreground">{r.mentor ? (isApproved ? "approved" : "waiting for approval") : "no times saved yet"}</p>
                    )}
                  </td>
                  <td className="p-3">{r.mentor ? r.mentor.openSlots : "-"}</td>
                  <td className="p-3">{r.mentor ? r.mentor.bookings : "-"}</td>
                  <td className="p-3">
                    <div className="flex flex-col items-start gap-2">
                      {!uploadsApproved && (
                        <Button size="sm" onClick={() => approveUploads(r.org)} disabled={busy !== null}>
                          {busy === `org:${r.org}` ? "Approving" : "Approve uploads"}
                        </Button>
                      )}
                      {r.mentor && !isApproved && (
                        <Button size="sm" onClick={() => approve(r.mentor!.id)} disabled={busy !== null}>
                          {busy === r.mentor.id ? "Approving" : "Approve mentor"}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td className="p-6 text-center text-muted-foreground" colSpan={8}>
                  Nobody here yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
