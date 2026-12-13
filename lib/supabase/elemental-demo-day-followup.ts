import "server-only";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { isFollowUpStatus, meanScores, safeHttpsUrl, type FollowUpStatus, type FollowUpStudent, type FollowUpTeam } from "@/lib/hackathon/elemental/demo-day-followup";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Demo Day follow-up list for staff (/admin/hackathon/elemental/mentoring).
 *
 * Service role only: the feedback table has RLS on and no grants, and this
 * reads names, schools, phones and Discord accounts of minors. The one caller
 * gates with requireAdmin. Errors carry only the table and the Postgres code,
 * never a row.
 */

const FEEDBACK = "elemental_demo_day_feedback";

export class DemoDayFollowUpNotSetUpError extends Error {
  constructor() {
    super("elemental_demo_day_feedback is not set up");
  }
}

function dbError(table: string, error: { code?: string }): Error {
  if (table === FEEDBACK && (error.code === "42P01" || error.code === "PGRST205")) return new DemoDayFollowUpNotSetUpError();
  return new Error(`${table}: ${error.code ?? "error"}`);
}

type FeedbackRow = {
  id: string;
  team_id: string | null;
  registration_member_id: string | null;
  typed_name: string | null;
  typed_team: string | null;
  contact: string | null;
  wants_mentoring: boolean;
  wants_continue: boolean;
  wants_shift_high: boolean;
  shift_high_reason: string | null;
  rating_day: number | null;
  rating_hackathon: number | null;
  nps: number | null;
  liked: string | null;
  improve: string | null;
  other: string | null;
  voted_popular: string | null;
  voted_talk: string | null;
  follow_up_status: string;
  follow_up_note: string | null;
  follow_up_updated_at: string | null;
};
type MemberRow = { id: string; registration_id: string; full_name: string; nickname: string | null; age: number | null; school: string | null; grade: string | null };
type RegistrationRow = { id: string; contact_phone: string | null; discord_username: string | null; discord_user_id: string | null; member_count: number | null };
type OrientationRow = { registration_id: string; full_name: string; experience: number | null; province: string | null; grade: string | null; faculty: string | null };
type TeamRow = { id: string; project_name: string | null; element: string | null; hackathon_team_id: string | null; finalist_at: string | null };
type HandinRow = { team_id: string | null; project_name: string | null; problem_th: string | null; video_url: string | null; prototype_url: string | null; is_published: boolean | null };
type ScoreRow = { team_id: string; works: number | null; evidence: number | null; problem: number | null; pitch: number | null };
type IslandMemberRow = { team_id: string | null; registration_member_id: string | null; discord_user_id: string | null };

const sameName = (a: string, b: string) => a.normalize("NFKC").trim().toLowerCase() === b.normalize("NFKC").trim().toLowerCase();

export async function listDemoDayFollowUps(): Promise<FollowUpStudent[]> {
  const db = createAdminClient();
  const { data, error } = await db
    .from(FEEDBACK)
    .select(
      "id, team_id, registration_member_id, typed_name, typed_team, contact, wants_mentoring, wants_continue, wants_shift_high, shift_high_reason, rating_day, rating_hackathon, nps, liked, improve, other, voted_popular, voted_talk, follow_up_status, follow_up_note, follow_up_updated_at",
    )
    .eq("edition", ELEMENTAL_EVENT_EDITION)
    .order("typed_team", { ascending: true })
    .range(0, 499);
  if (error) throw dbError(FEEDBACK, error);
  const rows = (data ?? []) as FeedbackRow[];
  if (rows.length === 0) return [];

  const teamIds = [...new Set(rows.flatMap((r) => (r.team_id ? [r.team_id] : [])))];
  const memberIds = [...new Set(rows.flatMap((r) => (r.registration_member_id ? [r.registration_member_id] : [])))];

  const [teamsRes, membersRes, islandRes, scoresRes] = await Promise.all([
    db.from("elemental_teams").select("id, project_name, element, hackathon_team_id, finalist_at").in("id", teamIds),
    db.from("hackathon_event_registration_members").select("id, registration_id, full_name, nickname, age, school, grade").in("id", memberIds),
    db.from("elemental_members").select("team_id, registration_member_id, discord_user_id").in("team_id", teamIds).eq("is_staff", false),
    db.from("elemental_final_scores").select("team_id, works, evidence, problem, pitch").in("team_id", teamIds),
  ]);
  if (teamsRes.error) throw dbError("elemental_teams", teamsRes.error);
  if (membersRes.error) throw dbError("hackathon_event_registration_members", membersRes.error);
  if (islandRes.error) throw dbError("elemental_members", islandRes.error);
  if (scoresRes.error) throw dbError("elemental_final_scores", scoresRes.error);

  const teamRows = (teamsRes.data ?? []) as TeamRow[];
  const members = (membersRes.data ?? []) as MemberRow[];
  const island = (islandRes.data ?? []) as IslandMemberRow[];
  const scores = (scoresRes.data ?? []) as ScoreRow[];

  // A hand-in is keyed by the web team; older rows used the island team id.
  const handinTeamIds = [...new Set(teamRows.flatMap((t) => (t.hackathon_team_id ? [t.id, t.hackathon_team_id] : [t.id])))];
  const registrationIds = [...new Set(members.map((m) => m.registration_id))];
  const [handinsRes, registrationsRes, orientationRes] = await Promise.all([
    db
      .from("hackathon_event_handins")
      .select("team_id, project_name, problem_th, video_url, prototype_url, is_published")
      .eq("event_slug", ELEMENTAL.slug)
      .in("team_id", handinTeamIds),
    db.from("hackathon_event_registrations").select("id, contact_phone, discord_username, discord_user_id, member_count").in("id", registrationIds),
    db.from("hackathon_orientation_answers").select("registration_id, full_name, experience, province, grade, faculty").in("registration_id", registrationIds),
  ]);
  if (handinsRes.error) throw dbError("hackathon_event_handins", handinsRes.error);
  if (registrationsRes.error) throw dbError("hackathon_event_registrations", registrationsRes.error);
  if (orientationRes.error) throw dbError("hackathon_orientation_answers", orientationRes.error);

  const handins = (handinsRes.data ?? []) as HandinRow[];
  const registrations = new Map(((registrationsRes.data ?? []) as RegistrationRow[]).map((r) => [r.id, r]));
  const orientation = (orientationRes.data ?? []) as OrientationRow[];
  const memberById = new Map(members.map((m) => [m.id, m]));

  const teams = new Map<string, FollowUpTeam>();
  for (const t of teamRows) {
    const handin = handins.find((h) => h.team_id === t.id || (t.hackathon_team_id !== null && h.team_id === t.hackathon_team_id)) ?? null;
    teams.set(t.id, {
      id: t.id,
      name: t.project_name ?? "",
      element: t.element,
      members: island.filter((m) => m.team_id === t.id).length,
      finalist: t.finalist_at !== null,
      project: handin?.project_name ?? null,
      problem: handin?.problem_th ?? null,
      videoUrl: safeHttpsUrl(handin?.video_url),
      prototypeUrl: safeHttpsUrl(handin?.prototype_url),
      inGallery: handin?.is_published === true,
      scores: meanScores(scores.filter((s) => s.team_id === t.id)),
    });
  }

  return rows.map((r) => {
    const member = r.registration_member_id ? (memberById.get(r.registration_member_id) ?? null) : null;
    const registration = member ? (registrations.get(member.registration_id) ?? null) : null;
    const answers = member ? orientation.filter((o) => o.registration_id === member.registration_id) : [];
    const answer = member ? (answers.find((o) => sameName(o.full_name, member.full_name)) ?? (answers.length === 1 ? answers[0] : null)) : null;
    const discordUserId = member ? (island.find((m) => m.registration_member_id === member.id)?.discord_user_id ?? null) : null;
    // The registration has one phone and one Discord name. They are this student's
    // only when they signed up alone, or when the Discord account is the same one.
    const own = registration !== null && (registration.member_count === 1 || (discordUserId !== null && registration.discord_user_id === discordUserId));
    return {
      id: r.id,
      status: isFollowUpStatus(r.follow_up_status) ? r.follow_up_status : "not_contacted",
      note: r.follow_up_note,
      followUpUpdatedAt: r.follow_up_updated_at,
      name: member?.full_name ?? r.typed_name ?? "",
      nickname: member?.nickname ?? null,
      matched: member !== null,
      school: member?.school ?? null,
      grade: member?.grade ?? answer?.grade ?? null,
      age: member?.age ?? null,
      province: answer?.province ?? null,
      faculty: answer?.faculty ?? null,
      experience: answer?.experience ?? null,
      phone: own ? (registration?.contact_phone ?? null) : null,
      discordUsername: own ? (registration?.discord_username ?? null) : null,
      discordUserId,
      contact: r.contact,
      wantsMentoring: r.wants_mentoring,
      wantsContinue: r.wants_continue,
      wantsShiftHigh: r.wants_shift_high === true,
      shiftHighReason: r.shift_high_reason,
      ratingDay: r.rating_day,
      ratingHackathon: r.rating_hackathon,
      nps: r.nps,
      liked: r.liked,
      improve: r.improve,
      other: r.other,
      votedPopular: r.voted_popular,
      votedTalk: r.voted_talk,
      typedTeam: r.typed_team,
      team: r.team_id ? (teams.get(r.team_id) ?? null) : null,
    };
  });
}

/** Saves how a follow-up went. Returns false when the row does not exist. The caller checks admin. */
export async function saveDemoDayFollowUp(input: { id: string; status: FollowUpStatus; note: string | null; adminId: string }): Promise<boolean> {
  const db = createAdminClient();
  const { data, error } = await db
    .from(FEEDBACK)
    .update({ follow_up_status: input.status, follow_up_note: input.note, follow_up_updated_at: new Date().toISOString(), follow_up_updated_by: input.adminId })
    .eq("id", input.id)
    .eq("edition", ELEMENTAL_EVENT_EDITION)
    .select("id");
  if (error) throw dbError(FEEDBACK, error);
  return (data ?? []).length === 1;
}
