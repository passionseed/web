import type { Metadata } from "next";

import { OwnerQaTable, type OwnerQaAdminRow, type OwnerQaMissing } from "@/components/admin/hackathon/elemental/OwnerQaTable";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { loadOwnerAdminRows } from "@/lib/hackathon/elemental/owner-admin";
import { qaOverlapPairs } from "@/lib/hackathon/elemental/owner-qa";
import { loadQaBoard, withQaStaff } from "@/lib/hackathon/elemental/owner-qa-store";

// Reads the bucket on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental owner Q&A sessions" };

/**
 * Staff only: every problem owner's group Q&A in time order, with the host
 * and Google Meet link staff fill in, an overlap warning (one staff host at
 * a time), and the owners with the mentor role who haven't picked yet.
 * Meet links are private (not in the public bucket), so this page reads
 * them on the server.
 */
export default async function OwnerQaPage() {
  await requireAdmin();
  let rows: OwnerQaAdminRow[] | null = null;
  let missing: OwnerQaMissing[] = [];
  try {
    const [board, owners] = await Promise.all([loadQaBoard(), loadOwnerAdminRows()]);
    const overlapping = new Set(qaOverlapPairs(board).flatMap(([a, b]) => [a.org, b.org]));
    rows = (await withQaStaff(board)).map((s) => ({
      org: s.org,
      name: s.name,
      element: s.element,
      startsAt: s.startsAt,
      minutes: s.minutes,
      savedAt: s.savedAt,
      visible: s.visible,
      awaitingApproval: s.awaitingApproval,
      host: s.staff?.host ?? "",
      meetUrl: s.staff?.meetUrl ?? "",
      staffUpdatedAt: s.staff?.updatedAt ?? null,
      overlaps: overlapping.has(s.org),
    }));
    const picked = new Set(board.map((s) => s.org));
    missing = owners
      .filter((o) => o.roles?.mentor && !picked.has(o.org))
      .map((o) => ({ org: o.org, name: o.name, element: o.element, email: o.email, mentorOnly: o.mentorOnly }));
  } catch (error) {
    console.error("[admin/hackathon/owners/qa] failed to load", error instanceof Error ? error.message : error);
  }
  if (!rows) return <AdminErrorState title="Could not load the Q&A sessions" message="The bucket didn't answer. Reload in a minute." />;
  return <OwnerQaTable rows={rows} missing={missing} />;
}
