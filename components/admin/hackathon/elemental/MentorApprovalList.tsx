"use client";

import { useState, useTransition } from "react";

import { setMentorApproval, type MentorAdminResult } from "@/app/admin/hackathon/elemental/mentors/actions";
import { Button } from "@/components/ui/button";
import { VISIBILITY_LABEL, mentorVisibility, type AdminMentor, type MentorVisibility } from "@/lib/hackathon/elemental/mentor-admin";

const VISIBILITY_STYLE: Record<MentorVisibility, string> = {
  visible: "bg-emerald-100 text-emerald-900",
  not_approved: "bg-amber-100 text-amber-900",
  paused: "bg-muted text-muted-foreground",
  no_hours: "bg-muted text-muted-foreground",
};

function MentorCard({ m }: { m: AdminMentor }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<MentorAdminResult | null>(null);
  const run = (approved: boolean) =>
    start(async () => {
      setResult(await setMentorApproval(m.id, approved));
    });
  const visibility = mentorVisibility(m);

  return (
    <article className="flex flex-wrap items-start gap-4 rounded-lg border bg-card p-4">
      {m.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.photoUrl} alt="" className="h-16 w-16 shrink-0 rounded-md object-cover" />
      ) : (
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">no photo</div>
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-base font-medium">{m.name || "(no name)"}</h3>
          <span className={`rounded px-2 py-0.5 text-xs font-medium ${VISIBILITY_STYLE[visibility]}`}>{VISIBILITY_LABEL[visibility]}</span>
        </div>
        <p className="text-sm text-muted-foreground">
          {[m.element ? `Problem owner · ${m.element}` : "Mentor", m.specialty, m.org].filter(Boolean).join(" · ")}
        </p>
        <p className="break-all text-xs text-muted-foreground">
          {m.email} · signed up {new Date(m.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} ·{" "}
          <span className="tabular-nums">{m.eventSlots}</span> open half-hours on 6 to 9 Dec · LINE {m.lineConnected ? "connected" : "not connected"}
        </p>
        {m.bio ? <p className="whitespace-pre-wrap pt-1 text-sm">{m.bio}</p> : null}
        {result && !result.ok ? (
          <p className="text-sm text-destructive" role="alert">
            {result.error}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {m.approved ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(false)}>
            {pending ? "Saving" : "Take back approval"}
          </Button>
        ) : (
          <Button size="sm" disabled={pending} onClick={() => run(true)}>
            {pending ? "Saving" : "Approve"}
          </Button>
        )}
      </div>
    </article>
  );
}

export function MentorApprovalList({ mentors }: { mentors: AdminMentor[] }) {
  if (mentors.length === 0) {
    return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Nobody has signed up as a mentor yet.</p>;
  }
  return (
    <div className="space-y-3">
      {mentors.map((m) => (
        <MentorCard key={m.id} m={m} />
      ))}
    </div>
  );
}
