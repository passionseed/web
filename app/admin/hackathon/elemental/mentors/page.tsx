import type { Metadata } from "next";
import Link from "next/link";

import { MentorApprovalList } from "@/components/admin/hackathon/elemental/MentorApprovalList";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { sortForAdmin, type AdminMentor } from "@/lib/hackathon/elemental/mentor-admin";
import { listElementalMentorsForAdmin } from "@/lib/supabase/elemental-mentor-admin";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental mentors" };

async function load(): Promise<AdminMentor[] | null> {
  try {
    return sortForAdmin(await listElementalMentorsForAdmin());
  } catch (error) {
    console.error("[admin mentors] load failed", error instanceof Error ? error.message : "error");
    return null;
  }
}

/**
 * Elemental mentors and problem owners: approve a sign-up so teams can book
 * their open hours on 6 to 9 Dec, or take the approval back. Admin only:
 * mentors' emails show here.
 */
export default async function AdminElementalMentorsPage() {
  await requireAdmin();
  const mentors = await load();
  const waiting = mentors?.filter((m) => !m.approved).length ?? 0;
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">Mentors</h2>
          <p className="text-sm text-muted-foreground">
            {mentors ? `${mentors.length} on the list, ${waiting} waiting for approval` : "Mentor list"} · teams only see approved mentors ·{" "}
            <Link href="/hackathon/mentor/register" className="underline underline-offset-4">
              sign-up page
            </Link>{" "}
            ·{" "}
            <Link href="/hackathon/elemental/mentors" className="underline underline-offset-4">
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
      {mentors ? <MentorApprovalList mentors={mentors} /> : <p className="text-sm text-muted-foreground">Mentors did not load. Refresh to try again.</p>}
    </div>
  );
}
