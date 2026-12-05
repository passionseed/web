import type { Metadata } from "next";

import { OwnerDigestsTable } from "@/components/admin/hackathon/elemental/OwnerDigestsTable";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { loadOwnerAdminRows, type OwnerAdminRow } from "@/lib/hackathon/elemental/owner-admin";

// Reads the bucket on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental owner digests" };

/**
 * Staff only: when each problem owner last got a digest of their teams, and
 * who is past "an update at least every 2 days". Links to each draft.
 */
export default async function OwnerDigestsPage() {
  await requireAdmin();
  let rows: OwnerAdminRow[] | null = null;
  try {
    rows = await loadOwnerAdminRows();
  } catch (error) {
    console.error("[admin/hackathon/owners/digests] failed to load", error instanceof Error ? error.message : error);
  }
  if (!rows) return <AdminErrorState title="Could not load the owners" message="The bucket didn't answer. Reload in a minute." />;
  return <OwnerDigestsTable rows={rows} now={new Date()} />;
}
