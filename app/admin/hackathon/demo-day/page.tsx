import type { Metadata } from "next";

import { DemoDayAdmin } from "@/components/admin/hackathon/elemental/DemoDayAdmin";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { listAnswersForAdmin } from "@/lib/supabase/elemental-demo-day-rsvp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Demo Day RSVP" };

/** Demo Day RSVP (Angpao, 2026-12-09). Admin only: students' and parents' names show here and nowhere else. */
export default async function AdminDemoDayPage() {
  await requireAdmin();
  let data: Awaited<ReturnType<typeof listAnswersForAdmin>> | null = null;
  let failed = false;
  try {
    data = await listAnswersForAdmin();
  } catch (error) {
    failed = true;
    console.error("[admin demo day] load failed", error instanceof Error ? error.message : "error");
  }
  return (
    <div className="min-w-0 space-y-4">
      <div>
        <h2 className="text-lg font-medium tracking-tight">Demo Day RSVP</h2>
        <p className="text-sm text-muted-foreground">
          Sat 12 Dec 2026, CSII. Students answer at /hackathon/elemental/demo-day by Thu 10 Dec 21:00. Parents sign by hand on the student&apos;s phone or from a link.
        </p>
      </div>
      {failed || !data ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          Couldn&apos;t load. If this is the first run, migration 20261209120000_elemental_demo_day_rsvp.sql isn&apos;t applied yet.
        </p>
      ) : (
        <DemoDayAdmin teams={data.teams} totals={data.totals} />
      )}
    </div>
  );
}
