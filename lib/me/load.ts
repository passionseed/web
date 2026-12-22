import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { isMentorRole } from "@/lib/shift-high/progress";
import { finished, type Submission } from "@/lib/shift-high/teams";
import { homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { getAlumniMember } from "@/lib/supabase/shift-alumni-members";
import { enrollmentsFor } from "@/lib/supabase/shift-high-enrollments";
import { listSubmissions, teamForUser, teamShipSeed } from "@/lib/supabase/shift-high-teams";
import { createServiceRoleClient } from "@/utils/supabase/server";

import { NO_FACTS, type HighTeam, type MeFacts, type ShiftSeat } from "./programs";

const reason = (error: unknown) =>
  (error as { code?: string } | null)?.code || (error instanceof Error ? error.message : "unknown");

/**
 * Everything /me needs to know about someone's programs. Never throws: each lookup fails on its
 * own, and `incomplete` says so, so nobody is told "no program" because a table was unreachable.
 *
 * Membership tables are service-role only. Previews and staging have no service key on purpose
 * (docs/operations/DEPLOYMENT_SETUP.md): there only the roles, read with the session, are known.
 */
export async function loadMeFacts(user: User, session: SupabaseClient): Promise<MeFacts> {
  let incomplete = false;
  const attempt = async <T>(what: string, read: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await read();
    } catch (error) {
      incomplete = true;
      console.error(`[me] ${what} unavailable`, reason(error));
      return fallback;
    }
  };

  const rolesRead = attempt("roles", () => rolesOf(session, user.id), []);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { ...NO_FACTS, roles: await rolesRead, incomplete: true };

  const db = createServiceRoleClient();
  const reviewRead = rolesRead.then((roles) =>
    roles.some(isMentorRole) ? attempt("review queue", () => reviewCounts(db), null) : null,
  );
  const [roles, review, highTeam, enrollment, applications, alumni, elemental, hackathonMentor] = await Promise.all([
    rolesRead,
    reviewRead,
    attempt("shift high team", () => highTeamOf(db, user.id), null),
    attempt("shift high enrolment", async () => (await enrollmentsFor(db, [user.id])).get(user.id) ?? null, null),
    attempt("shift applications", () => applicationSeats(db, user.id), []),
    attempt("shift alumni", () => alumniSeat(user.id), []),
    attempt("elemental", () => inElemental(user), false),
    attempt("hackathon mentor", () => isHackathonMentor(db, user.id), false),
  ]);

  return {
    roles,
    review,
    highTeam,
    highEnrolled: enrollment !== null,
    contestWinner: enrollment === "free_contest",
    shift: [...applications, ...alumni],
    elemental,
    hackathonMentor,
    incomplete,
  };
}

async function rolesOf(session: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await session.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).map((row) => row.role as string);
}

async function highTeamOf(db: SupabaseClient, userId: string): Promise<HighTeam | null> {
  const team = await teamForUser(db, userId);
  if (!team) return null;
  const [answers, shipSeed] = await Promise.all([
    // Without the answers the card still says which team and station.
    listSubmissions(db, team.id).catch((error: unknown): Submission[] => {
      console.error("[me] shift high answers unavailable", reason(error));
      return [];
    }),
    teamShipSeed(db, team.id),
  ]);
  // Newest first. A team may work one station ahead, so only this station's answer counts.
  const current = answers.find((a) => a.status !== "withdrawn" && a.station === team.station) ?? null;
  return {
    name: team.name,
    station: team.station,
    boardId: team.whiteboardId,
    shipSeed,
    danger: Boolean(team.dangerSince),
    answer: current?.status === "pending" || current?.status === "returned" ? current.status : "none",
    finished: finished(team, current),
  };
}

/** SHIFT applications linked to the account, except declined ones. */
async function applicationSeats(db: SupabaseClient, userId: string): Promise<ShiftSeat[]> {
  const { data, error } = await db
    .from("shift_applications")
    .select("cohort, status, paid_at, join_token")
    .eq("user_id", userId)
    .neq("status", "declined");
  if (error) throw error;
  return (data ?? []).map((row) => ({
    cohort: row.cohort as string,
    joinToken: (row.join_token as string | null) ?? null,
    confirmed: row.status === "accepted" || Boolean(row.paid_at),
  }));
}

/** The round someone told the alumni page they did, whether or not staff confirmed it. */
async function alumniSeat(userId: string): Promise<ShiftSeat[]> {
  const member = await getAlumniMember(userId);
  if (!member || member.status === "declined") return [];
  const confirmed = member.status === "confirmed";
  return [{ cohort: member.cohort, joinToken: null, confirmed, claimed: !confirmed }];
}

/** A paid hackathon seat, found by the account or by its Discord, the same way the hackathon home does. */
async function inElemental(user: User): Promise<boolean> {
  return (await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null)) !== null;
}

async function isHackathonMentor(db: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await db.from("mentor_profiles").select("id").eq("user_id", userId).eq("is_approved", true).limit(1);
  if (error) throw error;
  return Boolean(data?.length);
}

async function reviewCounts(db: SupabaseClient): Promise<{ waiting: number; stuck: number }> {
  const [pending, stuck] = await Promise.all([
    db.from("shift_high_submissions").select("team_id").eq("status", "pending"),
    db.from("shift_high_teams").select("id", { count: "exact", head: true }).not("danger_since", "is", null),
  ]);
  if (pending.error) throw pending.error;
  if (stuck.error) throw stuck.error;
  return { waiting: new Set((pending.data ?? []).map((row) => row.team_id)).size, stuck: stuck.count ?? 0 };
}
