import type { Metadata } from "next";

import { GuestList } from "@/components/admin/hackathon/elemental/GuestList";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import type { GuestRow } from "@/lib/hackathon/elemental/demo-day-guests";
import { GuestsNotSetUpError, listGuestsForAdmin } from "@/lib/supabase/elemental-demo-day-guests";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Demo Day guests" };

type Load = { status: "ok"; rows: GuestRow[] } | { status: "not_set_up" } | { status: "failed" };

async function load(): Promise<Load> {
  try {
    return { status: "ok", rows: await listGuestsForAdmin() };
  } catch (error) {
    if (error instanceof GuestsNotSetUpError) return { status: "not_set_up" };
    console.error("[admin demo day guests] load failed", error instanceof Error ? error.message : "error");
    return { status: "failed" };
  }
}

/** Demo Day guest sign-ups (HAC-121). Admin only: names and contacts show here and nowhere else. */
export default async function AdminDemoDayGuestsPage() {
  await requireAdmin();
  const result = await load();
  return (
    <div className="min-w-0 space-y-4">
      <div className="min-w-0">
        <h2 className="text-lg font-medium tracking-tight">Demo Day guests</h2>
        <p className="text-sm text-muted-foreground">
          Sat 12 Dec 2026, CSII. Guests sign up at /hackathon/elemental/demo-day/guest. Export the CSV for the name tags.
        </p>
      </div>
      {result.status === "ok" ? (
        <GuestList rows={result.rows} />
      ) : result.status === "not_set_up" ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          Not set up yet: waiting on migration 20261207140000_elemental_demo_day_guests.sql.
        </p>
      ) : (
        <p className="rounded-md border border-dashed p-4 text-sm text-destructive">Couldn&apos;t load the list. Reload to try again.</p>
      )}
    </div>
  );
}
