import type { Metadata } from "next";
import Link from "next/link";

import { KitRequestsList } from "@/components/admin/hackathon/elemental/KitRequestsList";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { KIT_REQUEST_DEADLINE, kitRequestsOpen } from "@/lib/hackathon/elemental/airgradient-kits";
import { KitRequestsNotSetUpError, listKitRequestsForAdmin, type AdminKitRequest } from "@/lib/supabase/elemental-kit-requests";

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

/**
 * AirGradient kit requests from Elemental teams, any element (Big, 2026-12-05). Admin only: the
 * shipping address shows here and nowhere else.
 */
export default async function AdminElementalKitRequestsPage() {
  await requireAdmin();
  const result = await load();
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
    </div>
  );
}
