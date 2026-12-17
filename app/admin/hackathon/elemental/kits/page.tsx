import type { Metadata } from "next";
import Link from "next/link";

import { KitRequestsList } from "@/components/admin/hackathon/elemental/KitRequestsList";
import { PrizeClaimsList } from "@/components/admin/hackathon/elemental/PrizeClaimsList";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { KIT_REQUEST_DEADLINE, kitRequestsOpen } from "@/lib/hackathon/elemental/airgradient-kits";
import { PRIZE_CLAIM_DEADLINE, PRIZE_CLAIM_PATH, prizeClaimsOpen } from "@/lib/hackathon/elemental/airgradient-prizes";
import { KitRequestsNotSetUpError, listKitRequestsForAdmin, type AdminKitRequest } from "@/lib/supabase/elemental-kit-requests";
import { listPrizeClaimsForAdmin, PrizeClaimsNotSetUpError, type AdminPrizeTeam } from "@/lib/supabase/elemental-prize-claims";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental kit requests" };

type Load = { status: "ok"; requests: AdminKitRequest[] } | { status: "not_set_up" } | { status: "failed" };

async function load(): Promise<Load> {
  try {
    return { status: "ok", requests: await listKitRequestsForAdmin() };
  } catch (error) {
    if (error instanceof KitRequestsNotSetUpError) return { status: "not_set_up" };
    console.error("[admin kit requests] load failed", error instanceof Error ? error.message : "error");
    return { status: "failed" };
  }
}

type PrizeLoad = { status: "ok"; teams: AdminPrizeTeam[] } | { status: "not_set_up" } | { status: "failed" };

async function loadPrizes(): Promise<PrizeLoad> {
  try {
    return { status: "ok", teams: await listPrizeClaimsForAdmin() };
  } catch (error) {
    if (error instanceof PrizeClaimsNotSetUpError) return { status: "not_set_up" };
    console.error("[admin prize claims] load failed", error instanceof Error ? error.message : "error");
    return { status: "failed" };
  }
}

function bangkok(date: Date): string {
  return date.toLocaleString("en-GB", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** The 5 prize teams: monitor or Claude API credit (Big, 2026-12-14). */
function PrizeSection({ result }: { result: PrizeLoad }) {
  return (
    <section className="space-y-3 border-t pt-6">
      <div className="min-w-0">
        <h2 className="text-lg font-medium tracking-tight">Prize monitors: AirGradient</h2>
        <p className="text-sm text-muted-foreground">
          5 prize teams pick their monitor or Claude API credit instead · answers {prizeClaimsOpen() ? "close" : "closed"} {bangkok(PRIZE_CLAIM_DEADLINE)}, Bangkok ·{" "}
          <Link href={PRIZE_CLAIM_PATH} className="underline underline-offset-4">
            claim page
          </Link>
        </p>
      </div>
      {result.status === "ok" ? (
        <PrizeClaimsList teams={result.teams} />
      ) : result.status === "not_set_up" ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          Not set up yet: waiting on migration 20261214150000_elemental_prize_claims.sql.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Prize answers did not load. Refresh to try again.</p>
      )}
    </section>
  );
}

/**
 * AirGradient kit requests from Elemental teams, any element (Big, 2026-12-05). Admin only: the
 * shipping address shows here and nowhere else.
 */
export default async function AdminElementalKitRequestsPage() {
  await requireAdmin();
  const [result, prizes] = await Promise.all([load(), loadPrizes()]);
  const open = kitRequestsOpen();
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">Kit requests: AirGradient</h2>
          <p className="text-sm text-muted-foreground">
            4 × Open Air, 1 × ONE · requests {open ? "close" : "closed"}{" "}
            {KIT_REQUEST_DEADLINE.toLocaleString("en-GB", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, Bangkok ·{" "}
            <Link href="/hackathon/elemental/airgradient" className="underline underline-offset-4">
              student page
            </Link>
          </p>
        </div>
        <Link
          href="/admin/hackathon/elemental"
          className="inline-flex min-h-9 items-center rounded-md border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          ← Back to progress
        </Link>
      </div>
      {result.status === "ok" ? (
        <KitRequestsList requests={result.requests} />
      ) : result.status === "not_set_up" ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          Not set up yet: waiting on migration 20261205150000_elemental_kit_requests.sql.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Kit requests did not load. Refresh to try again.</p>
      )}
      <PrizeSection result={prizes} />
    </div>
  );
}
