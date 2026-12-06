import "server-only";

import { createAdminClient } from "@/utils/supabase/admin";
import type { ReportReason } from "@/lib/hackathon/elemental/member-report";

/**
 * Reports about a teammate (hackathon_team_member_reports, migration
 * 20261206190000). Service role only: the report route checks the pay token
 * first, the admin page calls requireAdmin() first.
 */

const TABLE = "hackathon_team_member_reports";

export class MemberReportsNotSetUpError extends Error {
  constructor() {
    super(`${TABLE} is not set up yet`);
  }
}

function isMissingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

function dbError(error: { code?: string }): Error {
  if (isMissingTable(error)) return new MemberReportsNotSetUpError();
  return new Error(`${TABLE}: ${error.code ?? "error"}`);
}

export type ReportStatus = "open" | "removed" | "dismissed";

/** Save a report. "already": this reporter has an open report about this teammate, so nothing new is saved. */
export async function createMemberReport(input: {
  eventSlug: string;
  teamId: string;
  reporterId: string;
  reportedId: string;
  reportedName: string;
  reason: ReportReason;
  note: string | null;
}): Promise<{ state: "created"; id: string } | { state: "already" }> {
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .insert({
      event_slug: input.eventSlug,
      team_id: input.teamId,
      reporter_registration_id: input.reporterId,
      reported_registration_id: input.reportedId,
      reported_name: input.reportedName,
      reason: input.reason,
      note: input.note,
    })
    .select("id")
    .single();
  if (error?.code === "23505") return { state: "already" };
  if (error || !data) throw dbError(error ?? {});
  return { state: "created", id: data.id };
}

/** How many reports this sign-up sent since `since`. */
export async function reportsSentSince(reporterId: string, since: Date): Promise<number> {
  const { count, error } = await createAdminClient()
    .from(TABLE)
    .select("id", { count: "exact", head: true })
    .eq("reporter_registration_id", reporterId)
    .gte("created_at", since.toISOString());
  if (error) throw dbError(error);
  return count ?? 0;
}

export async function markReportNotified(id: string): Promise<void> {
  const { error } = await createAdminClient().from(TABLE).update({ staff_notified_at: new Date().toISOString() }).eq("id", id);
  if (error) throw dbError(error);
}

/** A person on a report, as the admin page shows them. */
export type ReportPerson = { registrationId: string; firstName: string; fullName: string | null };

export type AdminMemberReport = {
  id: string;
  teamId: string | null;
  teamName: string | null;
  reporter: ReportPerson;
  reported: ReportPerson;
  /** Whether the reported sign-up is still on the team the report was about. */
  reportedStillOnTeam: boolean;
  reason: ReportReason;
  note: string | null;
  status: ReportStatus;
  createdAt: string;
  handledAt: string | null;
  staffNotified: boolean;
};

type ReportRow = {
  id: string;
  team_id: string | null;
  reporter_registration_id: string;
  reported_registration_id: string;
  reported_name: string;
  reason: ReportReason;
  note: string | null;
  status: ReportStatus;
  created_at: string;
  handled_at: string | null;
  staff_notified_at: string | null;
};

type PersonRow = {
  id: string;
  team_id: string | null;
  hackathon_event_registration_members: { position: number; nickname: string | null; full_name: string }[] | null;
};

/** The event's reports, open first, then newest first. At most `limit`. */
export async function listMemberReportsForAdmin(eventSlug: string, limit = 200): Promise<AdminMemberReport[]> {
  const db = createAdminClient();
  const { data, error } = await db
    .from(TABLE)
    .select(
      "id, team_id, reporter_registration_id, reported_registration_id, reported_name, reason, note, status, created_at, handled_at, staff_notified_at",
    )
    .eq("event_slug", eventSlug)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw dbError(error);
  const rows = (data ?? []) as ReportRow[];
  if (!rows.length) return [];

  const personIds = [...new Set(rows.flatMap((r) => [r.reporter_registration_id, r.reported_registration_id]))];
  const teamIds = [...new Set(rows.map((r) => r.team_id).filter((id): id is string => Boolean(id)))];
  const [people, teams] = await Promise.all([
    db.from("hackathon_event_registrations").select("id, team_id, hackathon_event_registration_members(position, nickname, full_name)").in("id", personIds),
    teamIds.length ? db.from("hackathon_event_teams").select("id, name").in("id", teamIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (people.error) throw people.error;
  if (teams.error) throw teams.error;
  const personById = new Map(((people.data ?? []) as PersonRow[]).map((p) => [p.id, p]));
  const teamName = new Map(((teams.data ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));

  const person = (id: string, fallbackName: string): ReportPerson => {
    const lead = [...(personById.get(id)?.hackathon_event_registration_members ?? [])].sort((a, b) => a.position - b.position)[0];
    return {
      registrationId: id,
      firstName: lead ? lead.nickname || lead.full_name.split(" ")[0] : fallbackName,
      fullName: lead?.full_name ?? null,
    };
  };

  const order: Record<ReportStatus, number> = { open: 0, removed: 1, dismissed: 1 };
  return rows
    .map((r) => ({
      id: r.id,
      teamId: r.team_id,
      teamName: r.team_id ? (teamName.get(r.team_id) ?? null) : null,
      reporter: person(r.reporter_registration_id, "?"),
      reported: { ...person(r.reported_registration_id, r.reported_name), firstName: r.reported_name },
      reportedStillOnTeam: Boolean(r.team_id) && personById.get(r.reported_registration_id)?.team_id === r.team_id,
      reason: r.reason,
      note: r.note,
      status: r.status,
      createdAt: r.created_at,
      handledAt: r.handled_at,
      staffNotified: Boolean(r.staff_notified_at),
    }))
    .sort((a, b) => order[a.status] - order[b.status] || Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function setReportStatus(id: string, status: ReportStatus, adminId: string): Promise<void> {
  const handled = status === "open" ? { handled_at: null, handled_by: null } : { handled_at: new Date().toISOString(), handled_by: adminId };
  const { error } = await createAdminClient().from(TABLE).update({ status, ...handled }).eq("id", id);
  if (error) throw dbError(error);
}

/**
 * After staff take someone out of a team: every open report about them on
 * that team becomes "removed". Before the migration: nothing to close.
 */
export async function closeOpenReportsAbout(registrationId: string, teamId: string, adminId: string): Promise<void> {
  const { error } = await createAdminClient()
    .from(TABLE)
    .update({ status: "removed", handled_at: new Date().toISOString(), handled_by: adminId })
    .eq("reported_registration_id", registrationId)
    .eq("team_id", teamId)
    .eq("status", "open");
  if (error && !isMissingTable(error)) throw dbError(error);
}
