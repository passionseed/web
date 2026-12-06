"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import type { TeamAdminResult } from "@/app/admin/hackathon/elemental/teams/actions";
import { Input } from "@/components/ui/input";
import type { AdminTeam, AdminTeamMember } from "@/lib/supabase/elemental-team-roster";

import { TakeOutOfTeamButton } from "./TakeOutOfTeamButton";

const STATUS_STYLE: Record<AdminTeamMember["status"], string> = {
  paid: "text-emerald-700 dark:text-emerald-400",
  review: "text-amber-700 dark:text-amber-400",
  pending: "text-muted-foreground",
  cancelled: "text-muted-foreground line-through",
};

function matches(team: AdminTeam, q: string): boolean {
  if (!q) return true;
  const hay = [team.name, team.plot ?? "", team.element ?? "", ...team.members.flatMap((m) => [m.firstName, m.fullName])].join(" ").toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

function MemberRow({ m, team, teamChangeOpen, onDone }: { m: AdminTeamMember; team: AdminTeam; teamChangeOpen: boolean; onDone: (r: TeamAdminResult) => void }) {
  return (
    <li className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1">
      <span className="min-w-0">
        <span className="font-medium">{m.firstName}</span>
        <span className="text-muted-foreground"> · {m.fullName}</span>
        {m.extraPeople > 0 && <span className="text-muted-foreground"> +{m.extraPeople}</span>}
      </span>
      <span className="flex items-center gap-3 text-xs">
        <span className={STATUS_STYLE[m.status]}>{m.status}</span>
        <span className={m.discordLinked ? "" : "text-muted-foreground"} title={m.discordLinked ? "Discord linked" : "No Discord yet"}>
          {m.discordLinked ? "Discord ✓" : "no Discord"}
        </span>
        <TakeOutOfTeamButton
          registrationId={m.registrationId}
          teamId={team.id}
          name={m.firstName}
          teamName={team.name}
          teamChangeOpen={teamChangeOpen}
          variant="ghost"
          onDone={onDone}
        />
      </span>
    </li>
  );
}

function TeamCard({ team, openReports, teamChangeOpen }: { team: AdminTeam; openReports: number; teamChangeOpen: boolean }) {
  const [result, setResult] = useState<TeamAdminResult | null>(null);
  const tags = [team.element, team.plot ? `plot ${team.plot}` : null, team.islandStatus && team.islandStatus !== "active" ? team.islandStatus : null].filter(Boolean);
  return (
    <article className={`space-y-2 rounded-lg border bg-card p-4 ${openReports ? "border-red-300 dark:border-red-900" : ""}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="min-w-0 truncate text-base font-medium">{team.name}</h3>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          {tags.join(" · ")}
          {tags.length > 0 && " · "}
          {team.members.reduce((n, m) => n + 1 + m.extraPeople, 0)} people
          {openReports > 0 && (
            <a href="#reports" className="rounded bg-red-100 px-1.5 py-0.5 font-medium text-red-900 dark:bg-red-950 dark:text-red-200">
              {openReports} open report{openReports > 1 ? "s" : ""}
            </a>
          )}
        </span>
      </header>
      <ul className="divide-y text-sm">
        {team.members.map((m) => (
          <MemberRow key={m.registrationId} m={m} team={team} teamChangeOpen={teamChangeOpen} onDone={setResult} />
        ))}
      </ul>
      {result && (
        <p role="status" className={`text-sm ${result.ok ? "text-muted-foreground" : "text-destructive"}`}>
          {result.ok ? result.message : result.error}
        </p>
      )}
    </article>
  );
}

/** Every team and who is on it, with a search over team and people's names. */
export function TeamsRoster({
  teams,
  unteamedPaid,
  openReportsByTeam,
  teamChangeOpen,
}: {
  teams: AdminTeam[];
  unteamedPaid: AdminTeamMember[];
  openReportsByTeam: Record<string, number>;
  teamChangeOpen: boolean;
}) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const list = teams.filter((t) => matches(t, q.trim()));
    // Teams with an open report first, then by name (already sorted).
    return [...list].sort((a, b) => Number((openReportsByTeam[b.id] ?? 0) > 0) - Number((openReportsByTeam[a.id] ?? 0) > 0));
  }, [teams, q, openReportsByTeam]);
  const loneShown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? unteamedPaid.filter((m) => words.every((w) => `${m.firstName} ${m.fullName}`.toLowerCase().includes(w))) : unteamedPaid;
  }, [unteamedPaid, q]);

  return (
    <div className="space-y-4">
      <label className="relative block max-w-md">
        <span className="sr-only">Search teams and people</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a team, plot or name" className="pl-9" />
      </label>
      <p className="text-xs text-muted-foreground">
        {shown.length} of {teams.length} teams
      </p>
      <div className="grid gap-3 lg:grid-cols-2">
        {shown.map((t) => (
          <TeamCard key={t.id} team={t} openReports={openReportsByTeam[t.id] ?? 0} teamChangeOpen={teamChangeOpen} />
        ))}
      </div>
      <details className="rounded-lg border bg-card p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Paid, on no team ({loneShown.length}
          {loneShown.length !== unteamedPaid.length ? ` of ${unteamedPaid.length}` : ""})
        </summary>
        <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {loneShown.map((m) => (
            <li key={m.registrationId}>
              <span className="font-medium">{m.firstName}</span>
              <span className="text-muted-foreground"> · {m.fullName}</span>
              <span className="text-xs text-muted-foreground"> · {m.discordLinked ? "Discord ✓" : "no Discord"}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
