"use client";

import { useActionState, useTransition } from "react";

import { inviteByPlots, revokeTeam, type InviteResult } from "@/app/admin/hackathon/demo-day/actions";
import type { AdminTeam, AdminTotals } from "@/lib/supabase/elemental-demo-day-rsvp";

const STATE_LABEL = { none: "No answer", not_coming: "Not coming", waiting_parent: "Coming, waiting for parent", done: "Coming, signed" } as const;
const STATE_CLASS = { none: "text-muted-foreground", not_coming: "text-muted-foreground", waiting_parent: "text-amber-600", done: "text-emerald-600" } as const;

function when(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
}

function InviteBox() {
  const [result, action, pending] = useActionState<InviteResult | null, FormData>(inviteByPlots, null);
  return (
    <form action={action} className="space-y-2 rounded-md border p-4">
      <label className="block text-sm font-medium" htmlFor="plots">
        Invite teams by plot (one per line or comma), e.g. fire-88
      </label>
      <textarea id="plots" name="plots" rows={3} className="w-full rounded-md border bg-background p-2 font-mono text-sm" />
      <button type="submit" disabled={pending} className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50">
        {pending ? "Inviting…" : "Invite"}
      </button>
      {result && "error" in result && <p className="text-sm text-destructive">{result.error}</p>}
      {result && "invited" in result && (
        <p className="text-sm text-muted-foreground">
          Invited {result.invited.length}
          {result.notFound.length ? `. Not found: ${result.notFound.join(", ")}` : ""}
        </p>
      )}
    </form>
  );
}

function RevokeButton({ teamId }: { teamId: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="text-xs text-destructive underline disabled:opacity-50"
      onClick={() => {
        if (window.confirm("Revoke this team's invite? Its students lose the form.")) start(() => revokeTeam(teamId));
      }}
    >
      Revoke
    </button>
  );
}

/** Demo Day RSVP for staff: invites, every invited student's answer, signatures, letters. Names show here and nowhere else. */
export function DemoDayAdmin({ teams, totals }: { teams: AdminTeam[]; totals: AdminTotals }) {
  const tiles: [string, number][] = [
    ["Invited teams", totals.invitedTeams],
    ["Invited students", totals.invitedStudents],
    ["Coming", totals.coming],
    ["Signed", totals.signed],
    ["Waiting for parent", totals.waitingParent],
    ["Not coming", totals.notComing],
    ["No answer", totals.noAnswer],
    ["Letters", totals.letters],
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map(([label, n]) => (
          <div key={label} className="rounded-md border p-3">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="text-2xl font-semibold tabular-nums">{n}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <a className="underline" href="/api/admin/hackathon/demo-day/letters">
          Download letters CSV
        </a>
        <a className="underline" href="/admin/hackathon/guests">
          Guest list and name tags
        </a>
      </div>
      <InviteBox />
      {teams.map((t) => (
        <section key={t.teamId} className={`space-y-2 rounded-md border p-3 ${t.revoked ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-medium">
              {t.teamName} <span className="font-mono text-xs text-muted-foreground">{t.plot}</span>
              {t.revoked && <span className="ml-2 text-xs text-destructive">revoked</span>}
            </h3>
            {!t.revoked && <RevokeButton teamId={t.teamId} />}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-1 pr-2">Student</th>
                  <th className="py-1 pr-2">Answer</th>
                  <th className="py-1 pr-2">Parent</th>
                  <th className="py-1 pr-2">Photo</th>
                  <th className="py-1 pr-2">Letter</th>
                  <th className="py-1 pr-2">Guests</th>
                </tr>
              </thead>
              <tbody>
                {t.students.map((s) => (
                  <tr key={s.memberId} className="border-t align-top">
                    <td className="py-1 pr-2">
                      {s.fullName}
                      {s.nickname ? ` (${s.nickname})` : ""}
                    </td>
                    <td className={`py-1 pr-2 ${STATE_CLASS[s.state]}`}>
                      {STATE_LABEL[s.state]}
                      {s.late && <span className="ml-1 text-xs text-destructive">late</span>}
                    </td>
                    <td className="py-1 pr-2">
                      {s.parentSignedAt ? (
                        <>
                          {s.parentName} ({s.parentRelationship}, {s.parentPhone}), {s.parentSignMode === "link" ? "by link" : "on student's phone"}, {when(s.parentSignedAt)}{" "}
                          <a className="underline" href={`/api/admin/hackathon/demo-day/signature/${s.memberId}`} target="_blank" rel="noreferrer">
                            view signature
                          </a>
                        </>
                      ) : (
                        ""
                      )}
                    </td>
                    <td className="py-1 pr-2">{s.parentSignedAt ? (s.photoOk ? "yes" : "no photo") : ""}</td>
                    <td className="py-1 pr-2">{s.letterWanted ? `${s.letterSchool} · ${s.letterFullNameTh}` : ""}</td>
                    <td className="py-1 pr-2 tabular-nums">{s.guests || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
