import type { Metadata } from "next";
import { headers } from "next/headers";

import { DemoDayAdmin } from "@/components/admin/hackathon/elemental/DemoDayAdmin";
import { DemoDayLetters } from "@/components/admin/hackathon/elemental/DemoDayLetters";
import { DemoDayOpenSwitch } from "@/components/admin/hackathon/elemental/DemoDayOpenSwitch";
import { DemoDayTesters, type AdminTester } from "@/components/admin/hackathon/elemental/DemoDayTesters";
import { listTesters, testerToken } from "@/lib/supabase/elemental-demo-day-testers";
import { adminLetters, loadLetterSettings, studentsOpen } from "@/lib/supabase/elemental-demo-day-letters";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { listAnswersForAdmin } from "@/lib/supabase/elemental-demo-day-rsvp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Demo Day RSVP" };

/** Demo Day RSVP (Angpao, 2026-12-09). Admin only: students' and parents' names show here and nowhere else. */
export default async function AdminDemoDayPage() {
  await requireAdmin();
  let data: Awaited<ReturnType<typeof listAnswersForAdmin>> | null = null;
  let letters: Awaited<ReturnType<typeof adminLetters>> = [];
  let settings: Awaited<ReturnType<typeof loadLetterSettings>> | null = null;
  let testers: AdminTester[] = [];
  let open = false;
  let failed = false;
  try {
    data = await listAnswersForAdmin();
    open = await studentsOpen().catch(() => false);
    const h = await headers();
    const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "www.passionseed.org"}`;
    testers = (await listTesters().catch(() => [])).map((t) => ({
      id: t.id,
      fullName: t.full_name,
      teamName: t.team_name,
      link: `${origin}/hackathon/elemental/demo-day/test/${testerToken(t.id)}`,
      hasDiscord: Boolean(t.discord_user_id),
    }));
    // Letters load on their own, so a missing letters table never hides the answers.
    [letters, settings] = await Promise.all([adminLetters(), loadLetterSettings()]).catch((error: unknown) => {
      console.error("[admin demo day] letters load failed", error instanceof Error ? error.message : "error");
      return [[], null] as [typeof letters, typeof settings];
    });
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
        <>
          <DemoDayOpenSwitch open={open} invitedTeams={data.totals.invitedTeams} />
          <DemoDayTesters testers={testers} />
          {settings && <DemoDayLetters settings={settings} letters={letters} />}
          <DemoDayAdmin teams={data.teams} totals={data.totals} />
        </>
      )}
    </div>
  );
}
