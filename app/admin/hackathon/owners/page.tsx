import type { Metadata } from "next";

import { OwnersTable } from "@/components/admin/hackathon/elemental/OwnersTable";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { loadOwnerAdminRows, type OwnerAdminRow } from "@/lib/hackathon/elemental/owner-admin";

// Reads the bucket and the mentor tables on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental owners and judges" };

/**
 * Every problem owner and mentor: what they chose, whether the clip is in,
 * who judges (and comes to Demo Day), and mentor approval. Admin only, since
 * it shows contact emails.
 */
export default async function OwnersPage() {
  await requireAdmin();
  let rows: OwnerAdminRow[] | null = null;
  try {
    rows = await loadOwnerAdminRows();
  } catch (error) {
    console.error("[admin/hackathon/owners] failed to load", error instanceof Error ? error.message : error);
  }
  if (!rows) return <AdminErrorState title="Could not load the owners" message="The bucket or the mentor tables didn't answer. Reload in a minute." />;
  return <OwnersTable rows={rows} />;
}
