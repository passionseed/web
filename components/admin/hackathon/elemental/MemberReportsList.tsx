"use client";

import { useState, useTransition } from "react";

import { dismissReport, reopenReport, type TeamAdminResult } from "@/app/admin/hackathon/elemental/teams/actions";
import { Button } from "@/components/ui/button";
import { REPORT_REASON_EN, REPORT_REASON_TH } from "@/lib/hackathon/elemental/member-report";
import type { AdminMemberReport } from "@/lib/supabase/hackathon-member-reports";

import { TakeOutOfTeamButton } from "./TakeOutOfTeamButton";

const STATUS_STYLE: Record<AdminMemberReport["status"], string> = {
  open: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  removed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  dismissed: "bg-muted text-muted-foreground",
};

const STATUS_LABEL: Record<AdminMemberReport["status"], string> = {
  open: "open",
  removed: "taken out",
  dismissed: "dismissed",
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function ReportCard({ r, teamChangeOpen }: { r: AdminMemberReport; teamChangeOpen: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<TeamAdminResult | null>(null);
  const run = (fn: () => Promise<TeamAdminResult>) => start(async () => setResult(await fn()));
  const teamName = r.teamName ?? "(team gone)";

  return (
    <article className={`space-y-3 rounded-lg border bg-card p-4 ${r.status === "open" ? "border-red-300 dark:border-red-900" : ""}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-medium">
            {r.reported.firstName}
            {r.reported.fullName && <span className="font-normal text-muted-foreground"> · {r.reported.fullName}</span>}
          </h3>
          <p className="text-xs text-muted-foreground">
            on <span className="font-medium text-foreground">{teamName}</span> · reported by {r.reporter.firstName} · {when(r.createdAt)}
            {!r.staffNotified && " · no Discord ping"}
          </p>
        </div>
        <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
      </header>

      <dl className="space-y-2">
        <div>
          <dt className="text-xs font-medium text-muted-foreground">What happened</dt>
          <dd className="mt-0.5 text-sm">
            {REPORT_REASON_EN[r.reason]} <span className="text-muted-foreground">({REPORT_REASON_TH[r.reason]})</span>
          </dd>
        </div>
        {r.note && (
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Their note</dt>
            <dd className="mt-0.5 whitespace-pre-wrap rounded-md bg-muted/50 p-2 text-sm">{r.note}</dd>
          </div>
        )}
      </dl>

      <div className="flex flex-wrap items-center gap-2">
        {r.status === "open" && r.teamId && r.reportedStillOnTeam && (
          <TakeOutOfTeamButton
            registrationId={r.reported.registrationId}
            teamId={r.teamId}
            name={r.reported.firstName}
            teamName={teamName}
            teamChangeOpen={teamChangeOpen}
            variant="destructive"
            onDone={setResult}
          />
        )}
        {r.status === "open" && !r.reportedStillOnTeam && <span className="text-xs text-muted-foreground">No longer on this team.</span>}
        {r.status === "open" ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => dismissReport(r.id))}>
            Dismiss
          </Button>
        ) : (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => reopenReport(r.id))}>
            Reopen
          </Button>
        )}
      </div>
      {result && (
        <p role="status" className={`text-sm ${result.ok ? "text-muted-foreground" : "text-destructive"}`}>
          {result.ok ? result.message : result.error}
        </p>
      )}
    </article>
  );
}

/** Reports from students about a teammate, open first. */
export function MemberReportsList({ reports, teamChangeOpen }: { reports: AdminMemberReport[]; teamChangeOpen: boolean }) {
  if (!reports.length) {
    return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No reports yet.</p>;
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {reports.map((r) => (
        <ReportCard key={r.id} r={r} teamChangeOpen={teamChangeOpen} />
      ))}
    </div>
  );
}
