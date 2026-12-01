import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { DIGEST_DAYS, DIGEST_MAX_GAP_DAYS, digestStatus } from "@/lib/hackathon/elemental/owner-digest";
import type { OwnerAdminRow } from "@/lib/hackathon/elemental/owner-admin";

const short = (day: string | null) => (day ? `${Number(day.slice(8, 10))} Dec` : "never");

/**
 * The digest list: each owner with an element, the days a digest went, how
 * long since the last one, and whether they're past the 2-day gap. Owners
 * without an element or an email can't get one, so they're listed apart.
 */
export function OwnerDigestsTable({ rows, now }: { rows: OwnerAdminRow[]; now: Date }) {
  const eligible = rows.filter((r) => r.element && r.email && !r.mentorOnly);
  // Overdue first, then the longest wait.
  const statuses = eligible
    .map((r) => ({ row: r, status: digestStatus(r.digestDays, now) }))
    .sort((a, b) => Number(b.status.overdue) - Number(a.status.overdue) || (b.status.daysSince ?? 0) - (a.status.daysSince ?? 0));
  const overdue = statuses.filter((s) => s.status.overdue);
  const longest = statuses.reduce((max, s) => Math.max(max, s.status.daysSince ?? 0), 0);
  const left = rows.length - eligible.length;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4 text-sm">
        <p className="text-base font-medium">
          {overdue.length === 0 ? "Every owner is within 2 days" : `${overdue.length} of ${eligible.length} owners past ${DIGEST_MAX_GAP_DAYS} days`} · longest gap now{" "}
          {longest} {longest === 1 ? "day" : "days"}
        </p>
        <p className="mt-1 text-muted-foreground">
          Digests go on {DIGEST_DAYS.map((d) => short(d)).join(", ")} at 09:00 Bangkok, sent by <code>pnpm elemental:owner-digest --send</code> with{" "}
          <code>ELEMENTAL_OWNER_DIGEST_SEND=on</code>. The clock starts at the first one; drafts don&apos;t count. {left > 0 && `${left} owners without an element or an email can't get one.`}{" "}
          <Link className="underline underline-offset-4" href="/admin/hackathon/owners/digests/preview?demo=1">
            Demo digest
          </Link>
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Owner</th>
              <th className="p-3">Last digest</th>
              <th className="p-3">Days since</th>
              <th className="p-3">Sent</th>
              <th className="p-3">Next</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {statuses.map(({ row, status }) => (
              <tr key={row.org} className="border-t align-top">
                <td className="p-3">
                  <p className="font-medium">{row.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.element} · {row.org}
                  </p>
                </td>
                <td className="p-3">{short(status.lastDay)}</td>
                <td className="p-3">
                  {status.overdue ? (
                    <Badge variant="destructive">{status.lastDay ? `${status.daysSince} days` : "none yet"}</Badge>
                  ) : (
                    <span>{status.daysSince ?? "-"}</span>
                  )}
                </td>
                <td className="p-3">{row.digestDays.length > 0 ? row.digestDays.map((d) => short(d)).join(", ") : "-"}</td>
                <td className="p-3">{status.nextDay ? short(status.nextDay) : "done"}</td>
                <td className="p-3">
                  <Link className="underline underline-offset-4" href={`/admin/hackathon/owners/digests/preview?org=${encodeURIComponent(row.org)}`}>
                    Preview
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
