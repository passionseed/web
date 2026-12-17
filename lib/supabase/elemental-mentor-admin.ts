import { eventSlotCount, type AdminMentor } from "@/lib/hackathon/elemental/mentor-admin";
import { ensureElementalMentor } from "@/lib/supabase/elemental-mentor-door";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Staff reads and writes for the Elemental mentor list. Server only, and
 * every caller checks requireAdmin first: this reads mentors' emails.
 */

const EDITION = "elemental-2026";

type ProfileRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  profession: string | null;
  institution: string | null;
  bio: string | null;
  photo_url: string | null;
  line_user_id: string | null;
  is_approved: boolean | null;
  is_accepting_bookings: boolean | null;
  created_at: string;
};

/** Everyone on the edition's mentor list, owners and mentors. Throws on a database error. */
export async function listElementalMentorsForAdmin(edition = EDITION): Promise<AdminMentor[]> {
  const db = createAdminClient();
  const { data: listed, error } = await db.from("elemental_mentors").select("mentor_id, element").eq("edition", edition);
  if (error) throw new Error(`elemental_mentors: ${error.code ?? "error"}`);
  const rows = (listed ?? []) as { mentor_id: string; element: string | null }[];
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.mentor_id);

  const [profiles, hours] = await Promise.all([
    db
      .from("mentor_profiles")
      .select("id, full_name, email, profession, institution, bio, photo_url, line_user_id, is_approved, is_accepting_bookings, created_at")
      .in("id", ids),
    db.from("mentor_availability").select("mentor_id, day_of_week").in("mentor_id", ids).limit(20000),
  ]);
  if (profiles.error) throw new Error(`mentor_profiles: ${profiles.error.code ?? "error"}`);
  if (hours.error) throw new Error(`mentor_availability: ${hours.error.code ?? "error"}`);

  const byMentor = new Map<string, { day_of_week: number }[]>();
  for (const h of (hours.data ?? []) as { mentor_id: string; day_of_week: number }[]) {
    byMentor.set(h.mentor_id, [...(byMentor.get(h.mentor_id) ?? []), h]);
  }
  const element = new Map(rows.map((r) => [r.mentor_id, r.element]));
  return ((profiles.data ?? []) as ProfileRow[]).map((p) => ({
    id: p.id,
    name: (p.full_name ?? "").trim(),
    email: p.email ?? "",
    specialty: (p.profession ?? "").trim(),
    org: (p.institution ?? "").trim(),
    bio: (p.bio ?? "").trim(),
    photoUrl: typeof p.photo_url === "string" && p.photo_url.startsWith("https://") ? p.photo_url : null,
    element: element.get(p.id) ?? null,
    approved: p.is_approved === true,
    acceptingBookings: p.is_accepting_bookings !== false,
    lineConnected: Boolean(p.line_user_id),
    eventSlots: eventSlotCount(byMentor.get(p.id) ?? []),
    createdAt: p.created_at,
  }));
}

/**
 * Approves a mentor or takes the approval back. Only for someone already on
 * the edition's list, so this page can't approve a profile from another
 * event. Returns false when the mentor is not on the list.
 */
export async function setElementalMentorApproved(mentorId: string, approved: boolean, edition = EDITION): Promise<boolean> {
  const db = createAdminClient();
  const { data: listed, error: listError } = await db
    .from("elemental_mentors")
    .select("mentor_id")
    .eq("edition", edition)
    .eq("mentor_id", mentorId)
    .maybeSingle();
  if (listError) throw new Error(`elemental_mentors: ${listError.code ?? "error"}`);
  if (!listed) return false;
  const { error } = await db.from("mentor_profiles").update({ is_approved: approved }).eq("id", mentorId);
  if (error) throw new Error(`mentor_profiles: ${error.code ?? "error"}`);
  if (approved) await ensureElementalMentor(mentorId, edition);
  return true;
}
