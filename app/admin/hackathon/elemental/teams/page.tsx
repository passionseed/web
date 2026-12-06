import type { Metadata } from "next";
import Link from "next/link";

import { MemberReportsList } from "@/components/admin/hackathon/elemental/MemberReportsList";
import { TeamsRoster } from "@/components/admin/hackathon/elemental/TeamsRoster";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { teamChangeOpen } from "@/lib/hackathon/elemental/team-change";
import { loadElementalTeamRoster, type AdminTeamRoster } from "@/lib/supabase/elemental-team-roster";
import { MemberReportsNotSetUpError, listMemberReportsForAdmin, type AdminMemberReport } from "@/lib/supabase/hackathon-member-reports";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental teams and reports" };

type Reports = { status: "ok"; reports: AdminMemberReport[] } | { status: "not_set_up" } | { status: "failed" };
type Roster = { status: "ok"; roster: AdminTeamRoster } | { status: "failed" };

async function loadReports(): Promise<Reports> {
  try {
    return { status: "ok", reports: await listMemberReportsForAdmin(ELEMENTAL.slug) };
  } catch (error) {
    if (error instanceof MemberReportsNotSetUpError) return { status: "not_set_up" };
    console.error("[admin teams] reports load failed", error instanceof Error ? error.message : "error");
    return { status: "failed" };
  }
}

async function loadRoster(): Promise<Roster> {
  try {
    return { status: "ok", roster: await loadElementalTeamRoster(ELEMENTAL.slug) };
  } catch (error) {
    console.error("[admin teams] roster load failed", error instanceof Error ? error.message : "error");
    return { status: "failed" };
  }
}

/**
 * Every Elemental team and who is on it, and the reports students sent about
 * a teammate, with a way for staff to take someone out of a team (Big,
 * 2026-12-06). Admin only: full names and report notes show here and nowhere
 * else.
 */
export default async function AdminElementalTeamsPage() {
  await requireAdmin();
  const [reports, roster] = await Promise.all([loadReports(), loadRoster()]);
  const open = teamChangeOpen();
  const openReports = reports.status === "ok" ? reports.reports.filter((r) => r.status === "open") : [];
  const openReportsByTeam: Record<string, number> = {};
  for (const r of openReports) if (r.teamId) openReportsByTeam[r.teamId] = (openReportsByTeam[r.teamId] ?? 0) + 1;
  const people = roster.status === "ok" ? roster.roster.teams.reduce((n, t) => n + t.members.reduce((k, m) => k + 1 + m.extraPeople, 0), 0) : 0;

  return (
    <div className="min-w-0 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">Teams and reports</h2>
          <p className="text-sm tabular-nums text-muted-foreground">
            {roster.status === "ok" ? `${roster.roster.teams.length} teams · ${people} people on a team · ${roster.roster.unteamedPaid.length} paid on no team · ` : ""}
            web team changes {open ? "close" : "closed"}{" "}
            {new Date(ELEMENTAL.teamChangeClosesAt).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, Bangkok
          </p>
        </div>
        <Link
          href="/admin/hackathon/elemental"
          className="inline-flex min-h-9 items-center rounded-md border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          ← Back to progress
        </Link>
      </div>

      <section id="reports" aria-labelledby="reports-title" className="scroll-mt-6 space-y-3">
        <h3 id="reports-title" className="flex items-center gap-2 text-base font-medium">
          Reports from students
          {openReports.length > 0 && (
            <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-900 dark:bg-red-950 dark:text-red-200">{openReports.length} open</span>
          )}
        </h3>
        <p className="text-sm text-muted-foreground">
          A student picks a teammate and a reason on their team card (pay page and hackathon home). Staff get a ping in the staff Discord channel with the team and the
          reason only. A report never takes anyone out by itself.
        </p>
        {reports.status === "ok" ? (
          <MemberReportsList reports={reports.reports} teamChangeOpen={open} />
        ) : reports.status === "not_set_up" ? (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            Not set up yet: waiting on migration 20261206190000_elemental_member_reports.sql. Until then students see &ldquo;can&rsquo;t send yet&rdquo; and the teams
            below still work.
          </p>
        ) : (
          <p className="rounded-md border border-destructive/40 p-4 text-sm text-destructive">Couldn&rsquo;t load the reports. Refresh to try again.</p>
        )}
      </section>

      <section id="teams" aria-labelledby="teams-title" className="scroll-mt-6 space-y-3">
        <h3 id="teams-title" className="text-base font-medium">
          Teams
        </h3>
        {roster.status === "ok" ? (
          <TeamsRoster teams={roster.roster.teams} unteamedPaid={roster.roster.unteamedPaid} openReportsByTeam={openReportsByTeam} teamChangeOpen={open} />
        ) : (
          <p className="rounded-md border border-destructive/40 p-4 text-sm text-destructive">Couldn&rsquo;t load the teams. Refresh to try again.</p>
        )}
      </section>
    </div>
  );
}
