import type { Metadata } from "next";

import { ContactList } from "@/components/admin/hackathon/elemental/ContactList";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import type { ContactRow } from "@/lib/hackathon/elemental/gallery-contact";
import { ContactsNotSetUpError, listContactsForAdmin } from "@/lib/supabase/elemental-gallery-contacts";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental: contact requests" };

type Loaded = ContactRow[] | "not_set_up" | "failed";

async function load(): Promise<Loaded> {
  try {
    return await listContactsForAdmin();
  } catch (error) {
    if (error instanceof ContactsNotSetUpError) return "not_set_up";
    console.error("[gallery contact] list failed", error instanceof Error ? error.message : "error");
    return "failed";
  }
}

function Requests({ rows }: { rows: Loaded }) {
  if (rows === "not_set_up") {
    return (
      <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
        Not set up yet: waiting on migration 20261217180000_elemental_gallery_contacts.sql.
      </p>
    );
  }
  if (rows === "failed") {
    return <AdminErrorState title="Could not load the requests" message="The table didn't answer. Reload in a minute." />;
  }
  return <ContactList rows={rows} />;
}

/** People who asked to meet a gallery team. Admin only: their contacts show here and nowhere else. */
export default async function ContactRequestsPage() {
  await requireAdmin();
  const rows = await load();
  return (
    <div className="min-w-0 space-y-4">
      <div className="min-w-0">
        <h2 className="text-lg font-medium tracking-tight">Contact requests</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          People who asked to meet a team from its gallery page. The team hasn&apos;t seen the request. Check who it is, ask the
          team, then introduce them in a group with staff in it. Never hand over a student&apos;s contact.
        </p>
      </div>
      <Requests rows={rows} />
    </div>
  );
}
