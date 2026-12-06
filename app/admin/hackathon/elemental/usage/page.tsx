import type { Metadata } from "next";
import Link from "next/link";

import { AutoRefresh } from "@/components/admin/hackathon/elemental/AutoRefresh";
import { DashSection, QuietNotice } from "@/components/admin/hackathon/elemental/ProgressMeter";
import { UsageHistorySection } from "@/components/admin/hackathon/elemental/UsageHistorySection";
import { UsageLiveSection } from "@/components/admin/hackathon/elemental/UsageLiveSection";
import { UsageTeamsSection } from "@/components/admin/hackathon/elemental/UsageTeamsSection";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { bangkokDay, bangkokTime } from "@/lib/elemental/core/time";
import { shortDate } from "@/lib/hackathon/elemental/bangkok-date";
import { buildHistoryRows, toneCounts } from "@/lib/hackathon/elemental/board-usage";
import { resolvePublicEdition } from "@/lib/supabase/elemental";
import { loadElementalUsage, USAGE_MIGRATION } from "@/lib/supabase/elemental-usage";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental board usage" };

const LINK_CLASS =
  "inline-flex min-h-9 items-center rounded-md border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default async function AdminHackathonElementalUsagePage({
  searchParams,
}: {
  searchParams: Promise<{ edition?: string | string[] }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const edition = resolvePublicEdition(Array.isArray(sp.edition) ? sp.edition[0] : sp.edition);
  const now = new Date();
  const { usage, health } = await loadElementalUsage(edition, now);

  const snapshot = usage.status === "ok" ? usage.snapshot : null;
  const today = snapshot?.today ?? bangkokDay(now);
  const zeroToday = snapshot ? toneCounts(snapshot.teams).zero : null;

  return (
    <div className="min-w-0 space-y-4">
      <AutoRefresh />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">
            {ELEMENTAL.series}: {ELEMENTAL.edition} board usage
          </h2>
          <p className="text-sm tabular-nums text-muted-foreground">
            {edition} · refreshed {shortDate(today)} {bangkokTime(now)}, Bangkok · every minute
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/hackathon/elemental/boards" className={LINK_CLASS}>
            Team boards
          </Link>
          <Link href="/admin/hackathon/elemental" className={LINK_CLASS}>
            ← Back to progress
          </Link>
        </div>
      </div>

      {usage.status === "needs_migration" && (
        <QuietNotice>
          Needs db push: the usage numbers come from migration {USAGE_MIGRATION}, which is not on this database yet.
          The page fills in once it is pushed.
        </QuietNotice>
      )}
      {usage.status === "failed" && <QuietNotice>Usage numbers did not load. Refresh to try again.</QuietNotice>}

      <UsageLiveSection
        snapshot={snapshot}
        health={health}
        zeroToday={zeroToday}
        liveTeams={snapshot ? snapshot.teams.length : null}
      />

      {snapshot ? (
        <>
          <UsageTeamsSection teams={snapshot.teams} nowMs={now.getTime()} />
          <UsageHistorySection rows={buildHistoryRows(snapshot.history, snapshot.today)} />
        </>
      ) : (
        <DashSection id="usage-teams" title="Teams, quietest first">
          <QuietNotice>The team list appears once the usage numbers load.</QuietNotice>
        </DashSection>
      )}
    </div>
  );
}
