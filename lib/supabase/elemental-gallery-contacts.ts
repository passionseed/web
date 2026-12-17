import "server-only";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import type { GalleryEntry } from "@/lib/hackathon/elemental/gallery";
import { isContactStatus, type ContactInput, type ContactRow, type ContactStatus } from "@/lib/hackathon/elemental/gallery-contact";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Requests to meet a gallery team. Service role, server only: the table has RLS on and no
 * public grants. Writes come from the public form's server action after validation; reads
 * and status changes only after requireAdmin.
 *
 * Privacy: errors carry only the Postgres error code, never a row or a field value.
 */

const TABLE = "elemental_gallery_contacts";

export class ContactsNotSetUpError extends Error {
  constructor() {
    super(`${TABLE} is not set up yet`);
  }
}

function dbError(error: { code?: string }): Error {
  if (error.code === "42P01" || error.code === "PGRST205") return new ContactsNotSetUpError();
  return new Error(`${TABLE}: ${error.code ?? "error"}`);
}

export async function saveContact(entry: Pick<GalleryEntry, "id" | "projectName" | "teamName">, input: ContactInput): Promise<void> {
  const { error } = await createAdminClient().from(TABLE).insert({
    event_slug: ELEMENTAL.slug,
    handin_id: entry.id,
    project_name: entry.projectName,
    team_name: entry.teamName,
    full_name: input.name,
    organisation: input.organisation,
    email: input.email,
    phone_or_line: input.phoneOrLine,
    message: input.message,
  });
  if (error) throw dbError(error);
}

type DbRow = {
  id: string;
  handin_id: string | null;
  project_name: string;
  team_name: string | null;
  full_name: string;
  organisation: string | null;
  email: string | null;
  phone_or_line: string | null;
  message: string;
  status: string;
  handled_at: string | null;
  created_at: string;
};

function toRow(r: DbRow): ContactRow {
  return {
    id: r.id,
    handinId: r.handin_id,
    projectName: r.project_name,
    teamName: r.team_name,
    name: r.full_name,
    organisation: r.organisation,
    email: r.email,
    phoneOrLine: r.phone_or_line,
    message: r.message,
    status: isContactStatus(r.status) ? r.status : "new",
    handledAt: r.handled_at,
    createdAt: r.created_at,
  };
}

const PAGE = 500;

/** Every request, newest first, read page by page so none is cut off. Callers must have passed requireAdmin. */
export async function listContactsForAdmin(): Promise<ContactRow[]> {
  const admin = createAdminClient();
  const rows: ContactRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from(TABLE)
      .select("id, handin_id, project_name, team_name, full_name, organisation, email, phone_or_line, message, status, handled_at, created_at")
      .eq("event_slug", ELEMENTAL.slug)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw dbError(error);
    const page = (data ?? []) as DbRow[];
    rows.push(...page.map(toRow));
    if (page.length < PAGE) return rows;
  }
}

/** Callers must have passed requireAdmin. */
export async function setContactStatus(id: string, status: ContactStatus): Promise<void> {
  const { error } = await createAdminClient()
    .from(TABLE)
    .update({ status, handled_at: status === "new" ? null : new Date().toISOString() })
    .eq("id", id)
    .eq("event_slug", ELEMENTAL.slug);
  if (error) throw dbError(error);
}
