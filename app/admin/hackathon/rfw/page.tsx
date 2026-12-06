import type { Metadata } from "next";
import Link from "next/link";

import { RfwApplicationsList } from "@/components/admin/hackathon/RfwApplicationsList";
import { RFW, acceptingApplications } from "@/components/request-for-winners/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { RfwNotSetUpError, listRfwApplications, type RfwApplicationRow } from "@/lib/rfw/store";
import { createAdminClient } from "@/utils/supabase/admin";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Request for Winners applications" };

type Load = { status: "ok"; rows: RfwApplicationRow[] } | { status: "not_set_up" } | { status: "failed" };

async function load(): Promise<Load> {
  try {
    return { status: "ok", rows: await listRfwApplications(createAdminClient()) };
  } catch (error) {
    if (error instanceof RfwNotSetUpError) return { status: "not_set_up" };
    console.error("[admin rfw] load failed", error instanceof Error ? error.message : "error");
    return { status: "failed" };
  }
}

/** Applications from the /rfw form. Admin only: names and contact details of minors show here and nowhere else. */
export default async function AdminRfwPage() {
  await requireAdmin();
  const result = await load();
  const open = acceptingApplications();
  return (
    <div className="min-w-0 space-y-4">
      <div className="min-w-0">
        <h2 className="text-lg font-medium tracking-tight">{RFW.name}: applications</h2>
        <p className="text-sm text-muted-foreground">
          Form is {open ? "open" : "closed"} ·{" "}
          <Link href={RFW.path} className="underline underline-offset-4">
            public page
          </Link>
        </p>
      </div>
      {result.status === "ok" && <RfwApplicationsList rows={result.rows} />}
      {result.status === "not_set_up" && (
        <p className="rounded-md border border-border p-4 text-sm">
          The <code>rfw_applications</code> table isn&apos;t in the database yet. Run the migration (<code>supabase db push</code>).
        </p>
      )}
      {result.status === "failed" && <p className="rounded-md border border-border p-4 text-sm">Couldn&apos;t load applications. Reload in a moment.</p>}
    </div>
  );
}
