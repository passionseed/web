import type { Metadata } from "next";
import type { ReactNode } from "react";

import { GallerySwitch } from "@/components/admin/hackathon/GallerySwitch";
import { AdminEmptyState, AdminErrorState } from "@/components/admin/shared/AdminStates";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatBangkokDateTime } from "@/lib/admin/queue-tools/format";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { summarizeHandIns, type HandInRow, type MissingTeamRow } from "@/lib/hackathon/elemental/hand-ins-admin";
import { HAND_IN_TH } from "@/lib/hackathon/elemental/research";
import { listBeforeStartForAdmin, listHandInsForAdmin } from "@/lib/supabase/hackathon-research";

// Reads the hand-ins on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental: hand-ins" };

function Count({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-sm">{label}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
      {children}
    </a>
  );
}

function HandInsTable({ rows }: { rows: HandInRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[840px] text-sm">
        <thead className="text-left text-muted-foreground">
          <tr>
            <th className="py-2 pr-3 font-normal">Team</th>
            <th className="py-2 pr-3 font-normal">Project</th>
            <th className="py-2 pr-3 font-normal">Links</th>
            <th className="py-2 pr-3 font-normal">Last saved</th>
            <th className="py-2 font-normal">
              Gallery
              <span className="block text-xs">check names and schools first</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.teamKey} className="border-t align-top">
              <td className="py-2 pr-3">{r.team}</td>
              <td className="max-w-md py-2 pr-3">
                <p className="font-medium">{r.projectName}</p>
                <details className="text-muted-foreground">
                  <summary className="cursor-pointer text-xs">description</summary>
                  <p className="mt-1 whitespace-pre-line">{r.description}</p>
                </details>
              </td>
              <td className="py-2 pr-3">
                <ul className="space-y-0.5">
                  <li>
                    <ExternalLink href={r.videoUrl}>Video</ExternalLink>
                  </li>
                  {r.prototypeUrl && (
                    <li>
                      <ExternalLink href={r.prototypeUrl}>Prototype</ExternalLink>
                    </li>
                  )}
                  {r.botClipUrl && (
                    <li>
                      <ExternalLink href={r.botClipUrl}>Discord clip</ExternalLink>
                    </li>
                  )}
                </ul>
              </td>
              <td className="whitespace-nowrap py-2 pr-3 tabular-nums">
                {formatBangkokDateTime(r.updatedAt)}
                <span className="block text-xs text-muted-foreground">
                  {r.submittedBy ?? "unknown account"}
                  {r.updatedAt !== r.submittedAt && ` · first ${formatBangkokDateTime(r.submittedAt)}`}
                </span>
              </td>
              <td className="py-2">
                <GallerySwitch id={r.id} shown={r.isPublished} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MissingTable({ rows }: { rows: MissingTeamRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground">
          <tr>
            <th className="py-2 pr-3 font-normal">Team</th>
            <th className="py-2 pr-3 font-normal">Members</th>
            <th className="py-2 font-normal">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t align-top">
              <td className="py-2 pr-3">{r.team}</td>
              <td className="py-2 pr-3 text-muted-foreground">{r.members.join(", ")}</td>
              <td className="py-2">
                {r.locked ? "Locked: steps before the hand-in not done" : "Can hand in, hasn't"}
                {r.botClipUrl && (
                  <span className="block text-xs">
                    <ExternalLink href={r.botClipUrl}>Discord clip only</ExternalLink>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function loadHandIns() {
  try {
    const [before, handIns] = await Promise.all([listBeforeStartForAdmin(ELEMENTAL.slug), listHandInsForAdmin(ELEMENTAL.slug)]);
    return summarizeHandIns(before.regs, handIns.handIns, handIns.botClips);
  } catch (error) {
    console.error("[admin/hackathon/hand-ins] failed to load", error instanceof Error ? error.message : error);
    return null;
  }
}

/** Every team's hand-in for the current Elemental edition, and who still owes one. */
export default async function HandInsAdminPage() {
  await requireAdmin();
  const summary = await loadHandIns();
  if (!summary) {
    return <AdminErrorState title="Could not load the hand-ins" message="The hand-in tables didn't answer. Reload in a minute." />;
  }

  const { counts, handIns, missing } = summary;

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h2 className="text-lg font-medium tracking-tight">Hand-ins</h2>
        <p className="text-sm text-muted-foreground">
          One hand-in per team, from the web form. Any teammate can change it until {HAND_IN_TH}; this shows the latest save.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Count label="Teams handed in" value={counts.handedIn} note={`of ${counts.teams} paid teams`} />
        <Count label="Not handed in" value={counts.missing} />
        <Count label="Still locked" value={counts.missingLocked} note="Steps before the hand-in not done" />
        <Count label="Discord clip only" value={counts.botOnly} note="No web hand-in yet" />
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-medium">Handed in, newest first ({handIns.length})</h3>
        {handIns.length === 0 ? (
          <AdminEmptyState title="No hand-ins yet" description={`Hand-ins close ${HAND_IN_TH}.`} />
        ) : (
          <HandInsTable rows={handIns} />
        )}
      </div>

      {missing.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Not handed in yet ({missing.length})</h3>
          <MissingTable rows={missing} />
        </div>
      )}
    </div>
  );
}
