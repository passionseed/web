"use client";

import { useOptimistic, useState, useTransition } from "react";

import { markContact } from "@/app/admin/hackathon/contacts/actions";
import { formatBangkokDateTime } from "@/lib/admin/queue-tools/format";
import {
  CONTACT_STATUSES,
  countByStatus,
  waitingFirst,
  type ContactRow,
  type ContactStatus,
} from "@/lib/hackathon/elemental/gallery-contact";

const STATUS_LABELS: Record<ContactStatus, string> = { new: "New", linked: "Linked up", declined: "Declined" };

/** Every request to meet a gallery team, waiting ones first, each with its status. */
export function ContactList({ rows }: { rows: ContactRow[] }) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(rows, (current, change: { id: string; status: ContactStatus }) =>
    current.map((r) => (r.id === change.id ? { ...r, status: change.status } : r)),
  );
  const counts = countByStatus(shown);

  function mark(id: string, status: ContactStatus) {
    setFailedId(null);
    startTransition(async () => {
      setShown({ id, status });
      const result = await markContact(id, status);
      if (!result.ok) setFailedId(id);
    });
  }

  if (rows.length === 0) {
    return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No requests yet.</p>;
  }

  return (
    <div className="space-y-4">
      <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {CONTACT_STATUSES.map((s) => (
          <div key={s}>
            <dt className="text-muted-foreground">{STATUS_LABELS[s]}</dt>
            <dd className="text-xl font-medium tabular-nums">{counts[s]}</dd>
          </div>
        ))}
      </dl>
      <ul className="divide-y rounded-md border">
        {/* Ordered by the saved status, so a row doesn't jump away while it is being changed. */}
        {waitingFirst(rows).map(({ id }) => {
          const r = shown.find((s) => s.id === id)!;
          return (
            <li key={id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 p-4 text-sm">
              <div className="min-w-0 flex-1 basis-72 space-y-1">
                <p className="font-medium">
                  {r.handinId ? (
                    <a
                      href={`/hackathon/elemental/gallery/${r.handinId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-2"
                    >
                      {r.projectName}
                    </a>
                  ) : (
                    r.projectName
                  )}
                  {r.teamName && <span className="font-normal text-muted-foreground"> · {r.teamName}</span>}
                </p>
                <p className="break-words">
                  {r.name}
                  {r.organisation && <span className="text-muted-foreground"> · {r.organisation}</span>}
                </p>
                <p className="break-words text-muted-foreground">
                  {r.email && (
                    <a href={`mailto:${r.email}`} className="underline underline-offset-2">
                      {r.email}
                    </a>
                  )}
                  {r.email && r.phoneOrLine && " · "}
                  {r.phoneOrLine}
                </p>
                <p className="whitespace-pre-line break-words pt-1">{r.message}</p>
                <p className="text-xs text-muted-foreground">
                  Sent {formatBangkokDateTime(r.createdAt)}
                  {r.handledAt && r.status !== "new" && ` · handled ${formatBangkokDateTime(r.handledAt)}`}
                </p>
              </div>
              <div className="space-y-1">
                <label className="sr-only" htmlFor={`status-${id}`}>
                  Status of the request from {r.name}
                </label>
                <select
                  id={`status-${id}`}
                  value={r.status}
                  onChange={(e) => mark(id, e.target.value as ContactStatus)}
                  className="h-11 rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {CONTACT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
                {failedId === id && (
                  <p role="alert" className="text-xs text-destructive">
                    Couldn&apos;t save. Try again.
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
