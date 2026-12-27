import type { Metadata } from "next";
import Link from "next/link";

import { DashSection, QuietNotice } from "@/components/admin/hackathon/elemental/ProgressMeter";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { resolvePublicEdition } from "@/lib/supabase/elemental";
import { CONSENT_MIGRATION, VOICE_MIGRATION, formatMinutes, loadVoiceConsentTotals, loadVoiceTotals } from "@/lib/supabase/elemental-voice";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental voice rooms" };

/**
 * HAC-117: how long each team's students sat in their own voice room, how
 * much of it unmuted, and how much of it together (two or more at once).
 * Voice state only, never audio. Internal research; not shown to students.
 */
export default async function AdminElementalVoicePage({ searchParams }: { searchParams: Promise<{ edition?: string | string[] }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const edition = resolvePublicEdition(Array.isArray(sp.edition) ? sp.edition[0] : sp.edition);
  const [totals, consent] = await Promise.all([loadVoiceTotals(edition), loadVoiceConsentTotals(edition)]);
  const rows = totals.status === "ok" ? totals.rows : [];
  const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + pick(r), 0);
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">
            {ELEMENTAL.series}: {ELEMENTAL.edition} voice rooms
          </h2>
          <p className="text-sm tabular-nums text-muted-foreground">
            {edition} · {rows.length} teams seen · {formatMinutes(sum((r) => r.roomMinutes))} student time in team rooms · {formatMinutes(sum((r) => r.togetherMinutes))} together
          </p>
        </div>
        <Link href="/admin/hackathon/elemental" className="inline-flex min-h-9 items-center rounded-md border border-border px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
          ← Back to progress
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">
        Students only, in their own team&apos;s voice room (other channels are never logged). &quot;In room&quot;, &quot;Unmuted&quot;, &quot;Camera&quot; and
        &quot;Screen share&quot; add up each student&apos;s time, so two students for an hour is 2h. &quot;Together&quot; is clock time with two or more of the
        team in the room at once. The bot logs who is in
        which room and whether they are muted, never audio, and only while <span className="font-mono">ELEMENTAL_VOICE_LOG=1</span> is set on it.
      </p>
      <DashSection id="voice-consent" title="Who agreed" meta="counts only">
        {consent.status === "not_migrated" ? (
          <QuietNotice>The consent table is not in this database yet ({CONSENT_MIGRATION}).</QuietNotice>
        ) : consent.status === "error" ? (
          <QuietNotice>Could not read the answers ({consent.message}).</QuietNotice>
        ) : (
          <p className="text-sm tabular-nums">
            {consent.ok} ok · {consent.notOk} not ok · {consent.unanswered} linked Discord accounts have not answered. Only people who said ok are logged.
          </p>
        )}
      </DashSection>
      <DashSection id="voice-teams" title="Per team" meta="sorted by time together">
        {totals.status === "not_migrated" ? (
          <QuietNotice>The voice log tables are not in this database yet ({VOICE_MIGRATION}).</QuietNotice>
        ) : totals.status === "error" ? (
          <QuietNotice>Could not read the voice log ({totals.message}).</QuietNotice>
        ) : rows.length === 0 ? (
          <QuietNotice>No voice time logged yet.</QuietNotice>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-1 pr-3 font-medium">Team</th>
                  <th className="py-1 pr-3 font-medium">Students seen</th>
                  <th className="py-1 pr-3 font-medium">In room</th>
                  <th className="py-1 pr-3 font-medium">Together</th>
                  <th className="py-1 pr-3 font-medium">Unmuted</th>
                  <th className="py-1 pr-3 font-medium">Camera</th>
                  <th className="py-1 font-medium">Screen share</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.teamId} className="border-t">
                    <td className="py-1.5 pr-3">
                      {r.slot !== null ? `${String(r.slot).padStart(2, "0")} · ` : ""}
                      {r.projectName}
                    </td>
                    <td className="py-1.5 pr-3">{r.studentsSeen}</td>
                    <td className="py-1.5 pr-3">{formatMinutes(r.roomMinutes)}</td>
                    <td className="py-1.5 pr-3">{formatMinutes(r.togetherMinutes)}</td>
                    <td className="py-1.5 pr-3">{formatMinutes(r.unmutedMinutes)}</td>
                    <td className="py-1.5 pr-3">{formatMinutes(r.cameraMinutes)}</td>
                    <td className="py-1.5">{formatMinutes(r.screenMinutes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashSection>
    </div>
  );
}
