import type { Metadata } from "next";
import Link from "next/link";

import { DashSection, QuietNotice } from "@/components/admin/hackathon/elemental/ProgressMeter";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { bangkokTime } from "@/lib/elemental/core/time";
import { ROSTER_BUCKET_LABEL, type RosterBucket } from "@/lib/hackathon/elemental/discord-page";
import { ELEMENTAL_DISCORD_PAGE } from "@/lib/hackathon/elemental/discordLink";
import { loadDiscordRoster } from "@/lib/supabase/elemental-discord-roster";

// Reads Supabase and Discord on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental Discord chase list" };

const BUCKETS: RosterBucket[] = ["conflict", "not_in_server", "no_discord", "no_account"];

/**
 * HAC-117: paid students who are not in the event Discord yet, with the
 * reason, so staff can chase them. Every one of them gets the same permanent
 * link, passionseed.org/hackathon/discord, which fixes whatever is missing.
 * "In server" is a live look at Discord when the bot may list members;
 * otherwise it falls back to discord_joined_at.
 */
export default async function AdminElementalDiscordPage() {
  await requireAdmin();
  const roster = await loadDiscordRoster();
  const { totals, counts, chase } = roster;
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">
            {ELEMENTAL.series}: {ELEMENTAL.edition} Discord chase list
          </h2>
          <p className="text-sm tabular-nums text-muted-foreground">
            {totals.paid} paid · {totals.linked} Discord linked · {totals.joinedRecorded} added by the bot
            {totals.inServerLive !== null ? ` · ${totals.inServerLive} in the server now` : ""} · {bangkokTime(new Date())}, Bangkok
          </p>
        </div>
        <Link href="/admin/hackathon/elemental" className="inline-flex min-h-9 items-center rounded-md border border-border px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
          ← Back to progress
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">
        Send every student here the same link: <span className="font-mono text-foreground">passionseed.org{ELEMENTAL_DISCORD_PAGE}</span>. It signs them in, links
        Discord and adds them to the server and their team room.
        {!roster.live && " Discord did not answer the member list, so “not in server” uses what the bot recorded (a student who left still counts as in)."}
      </p>
      {BUCKETS.map((bucket) => {
        const rows = chase.filter((r) => r.bucket === bucket);
        return (
          <DashSection key={bucket} id={`discord-${bucket}`} title={ROSTER_BUCKET_LABEL[bucket]} meta={`${counts[bucket]}`}>
            {rows.length === 0 ? (
              <QuietNotice>Nobody.</QuietNotice>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="py-1 pr-3 font-medium">Student</th>
                      <th className="py-1 pr-3 font-medium">Team</th>
                      <th className="py-1 pr-3 font-medium">Contact email</th>
                      <th className="py-1 pr-3 font-medium">Discord</th>
                      <th className="py-1 font-medium">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-t align-top">
                        <td className="py-1.5 pr-3">{r.name}</td>
                        <td className="py-1.5 pr-3">{r.teamName ?? "—"}</td>
                        <td className="py-1.5 pr-3 break-all">{r.contactEmail ?? "—"}</td>
                        <td className="py-1.5 pr-3">{r.discordUsername ?? "—"}</td>
                        <td className="py-1.5 text-muted-foreground">{r.reason ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DashSection>
        );
      })}
    </div>
  );
}
