import type { Metadata } from "next";
import Link from "next/link";

import { DemoDayFollowUpList } from "@/components/admin/hackathon/elemental/DemoDayFollowUpList";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import type { FollowUpStudent } from "@/lib/hackathon/elemental/demo-day-followup";
import { DemoDayFollowUpNotSetUpError, listDemoDayFollowUps } from "@/lib/supabase/elemental-demo-day-followup";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental mentoring follow-up" };

type Load = { status: "ok"; students: FollowUpStudent[] } | { status: "not_set_up" } | { status: "failed" };

async function load(): Promise<Load> {
  try {
    return { status: "ok", students: await listDemoDayFollowUps() };
  } catch (error) {
    if (error instanceof DemoDayFollowUpNotSetUpError) return { status: "not_set_up" };
    console.error("[admin mentoring follow-up] load failed", error instanceof Error ? error.message : "error");
    return { status: "failed" };
  }
}

/**
 * Students who asked for follow-up on the Demo Day feedback form (Angpao, 2026-12-13): who ticked
 * "help mentor our team" or "keep working on the project", with their school, contact, team,
 * hand-in and scores. Admin only: names and contacts of minors show here and nowhere else.
 */
export default async function AdminElementalMentoringPage() {
  await requireAdmin();
  const result = await load();
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">Mentoring follow-up</h2>
          <p className="text-sm text-muted-foreground">
            Students who asked for follow-up on the Demo Day feedback form (12 Dec) or signed up on the SHIFT High form. Click a student for everything we know about them, and to set a status and a note. Staff only: do not share or screenshot.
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
        result.students.length > 0 ? (
          <DemoDayFollowUpList students={result.students} />
        ) : (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            No answers imported yet. Run scripts/elemental-import-demo-day-feedback.ts with an export of the vote app.
          </p>
        )
      ) : result.status === "not_set_up" ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          Not set up yet: waiting on migration 20261213090000_elemental_demo_day_feedback.sql.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">The list did not load. Refresh to try again.</p>
      )}
    </div>
  );
}
