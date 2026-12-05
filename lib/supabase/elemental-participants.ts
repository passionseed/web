import "server-only";

import { createAdminClient } from "@/utils/supabase/admin";
import type { ParticipantRow } from "@/lib/hackathon/elemental/participants";

/**
 * Rows for the participants analysis page. Service role, so the page must
 * call requireAdmin() first. Contact emails are read only to check who also
 * signed up for The Next Decade; they never leave this function.
 */

const PAGE = 1000;

type RawRegistration = {
  status: ParticipantRow["status"];
  source: string | null;
  heard_from: string | null;
  created_at: string;
  paid_at: string | null;
  team_id: string | null;
  wants_team_matching: boolean | null;
  buddy_pass_from_registration_id: string | null;
  contact_email: string | null;
  hackathon_event_registration_members: { age: number; grade: string | null; school: string | null }[] | null;
};

/** Lower-cased emails of The Next Decade 2026 sign-ups (hackathon_participants). */
async function nextDecadeEmails(): Promise<Set<string>> {
  const db = createAdminClient();
  const out = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("hackathon_participants")
      .select("email")
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of data ?? []) if (r.email) out.add(String(r.email).trim().toLowerCase());
    if (!data || data.length < PAGE) return out;
  }
}

export async function listParticipantRows(eventSlug: string): Promise<ParticipantRow[]> {
  const db = createAdminClient();
  const regs: RawRegistration[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("hackathon_event_registrations")
      .select(
        "status, source, heard_from, created_at, paid_at, team_id, wants_team_matching, buddy_pass_from_registration_id, contact_email, hackathon_event_registration_members(age, grade, school)",
      )
      .eq("event_slug", eventSlug)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    regs.push(...((data ?? []) as unknown as RawRegistration[]));
    if (!data || data.length < PAGE) break;
  }

  // The returning check is a nice-to-have: if it fails, nobody is marked returning.
  const previous = await nextDecadeEmails().catch((error) => {
    console.error("[elemental-participants] Next Decade emails failed to load", error);
    return new Set<string>();
  });

  return regs.map((r) => ({
    status: r.status,
    source: r.source,
    heardFrom: r.heard_from,
    createdAt: r.created_at,
    paidAt: r.paid_at,
    teamId: r.team_id,
    wantsTeamMatching: Boolean(r.wants_team_matching),
    buddyPass: Boolean(r.buddy_pass_from_registration_id),
    returning: Boolean(r.contact_email && previous.has(r.contact_email.trim().toLowerCase())),
    members: (r.hackathon_event_registration_members ?? []).map((m) => ({
      age: m.age,
      grade: m.grade,
      school: m.school ?? "",
    })),
  }));
}
