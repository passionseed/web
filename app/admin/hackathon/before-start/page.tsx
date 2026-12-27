import type { Metadata } from "next";

import { MarkOfflineConsent, UndoOfflineConsent } from "@/components/admin/hackathon/OfflineParentConsent";
import { AdminEmptyState, AdminErrorState } from "@/components/admin/shared/AdminStates";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatBangkokDateTime } from "@/lib/admin/queue-tools/format";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import {
  OFFLINE_VIA_LABEL,
  PENDING_STEP_LABEL,
  summarizeBeforeStart,
  type BeforeStartAdminCounts,
  type BeforeStartOfflineRow,
} from "@/lib/hackathon/elemental/before-start-admin";
import { HAND_IN_TH } from "@/lib/hackathon/elemental/research";
import { listBeforeStartForAdmin } from "@/lib/supabase/hackathon-research";

// Reads the sign-ups on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental: before the hand-in" };

function Count({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-sm">{label}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function Counts({ c }: { c: BeforeStartAdminCounts }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      <Count label="Paid students ready" value={c.ready} note={`of ${c.students} paid`} />
      <Count label="Teams that can't hand in yet" value={c.teamsLocked} note={`of ${c.teams} teams · ${c.handIns} handed in`} />
      <Count label="No certificate yet" value={c.noCertificate} note="Under 20 with no parent's yes" />
      <Count label="Questionnaire not answered" value={c.needQuestionnaire} />
      <Count
        label="Parent sign-off pending"
        value={c.needParent}
        note={`${c.parentNotSent} no email yet · ${c.parentWaiting} emailed · ${c.parentDeclinedOrWithdrawn} declined or withdrew`}
      />
      <Count label="Parent OK'd by LINE or paper" value={c.parentOffline} note="Counts for the hand-in, never for research" />
      <Count label="Discord not connected" value={c.noDiscord} note="They can't see these steps until they connect" />
    </div>
  );
}

function OfflineList({ rows }: { rows: BeforeStartOfflineRow[] }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">Parent sign-off recorded by staff ({rows.length})</h3>
      <p className="text-xs text-muted-foreground">
        Counts for the hand-in only, never as a research yes. If the parent later answers on the email link, their
        answer wins. Undo if it was a mistake or the parent took it back.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-2 pr-3 font-normal">Team</th>
              <th className="py-2 pr-3 font-normal">Student</th>
              <th className="py-2 pr-3 font-normal">How, and the note</th>
              <th className="py-2 pr-3 font-normal">Recorded</th>
              <th className="py-2 font-normal" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t align-top">
                <td className="py-2 pr-3">{r.team ?? <span className="text-muted-foreground">no team</span>}</td>
                <td className="py-2 pr-3 font-medium">{r.name}</td>
                <td className="py-2 pr-3">
                  {r.via ? OFFLINE_VIA_LABEL[r.via] : "Other"}
                  {r.note && <span className="block text-xs text-muted-foreground">{r.note}</span>}
                </td>
                <td className="whitespace-nowrap py-2 pr-3 tabular-nums">
                  {formatBangkokDateTime(r.at)}
                  <span className="block text-xs text-muted-foreground">by {r.by ?? "a removed account"}</span>
                </td>
                <td className="py-2">
                  <UndoOfflineConsent memberId={r.memberId} name={r.name} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Paid Elemental students with a step left: the start questionnaire, or
 * (under 20) a parent's sign-off. Only the questionnaire or a parent's no
 * stops the team's hand-in; no parent's yes means no certificate. Admin only. Shows names
 * and where each one is stuck, never answers, research choices or parent
 * emails. Contact details are on Sign-ups and slips.
 *
 * When a parent never answers the email but confirms by LINE or on paper,
 * staff record it here with a note; it unlocks the hand-in, never research.
 */
export default async function BeforeStartAdminPage() {
  await requireAdmin();
  let data: Awaited<ReturnType<typeof listBeforeStartForAdmin>> | null = null;
  try {
    data = await listBeforeStartForAdmin(ELEMENTAL.slug);
  } catch (error) {
    console.error("[admin/hackathon/before-start] failed to load", error instanceof Error ? error.message : error);
  }
  if (!data) {
    return (
      <AdminErrorState
        title="Could not load the steps before the hand-in"
        message="The sign-up tables didn't answer, or the 20261201205000 migration isn't applied yet. Reload in a minute."
      />
    );
  }

  const { counts, rows, offline } = summarizeBeforeStart(data.regs, data.handIns);

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h2 className="text-lg font-medium tracking-tight">Before the hand-in</h2>
        <p className="text-sm text-muted-foreground">
          A team can hand in on the web unless a parent has said no. An unanswered start questionnaire or a parent
          who hasn&apos;t answered doesn&apos;t stop the team, but a student with no parent&apos;s yes gets no
          certificate until the parent says yes. Hand-ins close {HAND_IN_TH}.
        </p>
      </div>

      <Counts c={counts} />

      {rows.length === 0 ? (
        <AdminEmptyState title="Nobody is waiting" description="Every paid student has done both steps." />
      ) : (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Still waiting, longest first ({rows.length})</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-normal">Team</th>
                  <th className="py-2 pr-3 font-normal">Student</th>
                  <th className="py-2 pr-3 font-normal">Pending</th>
                  <th className="py-2 font-normal">Since</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-t align-top">
                    <td className="py-2 pr-3">{r.team ?? <span className="text-muted-foreground">no team</span>}</td>
                    <td className="py-2 pr-3 font-medium">{r.name}</td>
                    <td className="py-2 pr-3">
                      <ul className="space-y-0.5">
                        {r.steps.map((s) => (
                          <li key={s}>{PENDING_STEP_LABEL[s]}</li>
                        ))}
                      </ul>
                      {r.noCertificate && (
                        <p className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900">
                          No certificate until the parent says yes
                        </p>
                      )}
                      {!r.blocksHandIn && <p className="mt-1 text-xs text-muted-foreground">Doesn&apos;t stop the team&apos;s hand-in</p>}
                      {r.canMarkOffline && (
                        <div className="mt-2">
                          <MarkOfflineConsent memberId={r.memberId} name={r.name} />
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-2 tabular-nums">
                      {formatBangkokDateTime(r.since)}
                      <span className="block text-xs text-muted-foreground">{r.sinceLabel}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {offline.length > 0 && <OfflineList rows={offline} />}
    </div>
  );
}
