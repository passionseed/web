import "server-only";

import type { User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  decideTeamNotesRole,
  isTeamId,
  onsiteSummary,
  staffDisplayName,
  type TeamNotesRole,
} from "@/lib/hackathon/elemental/team-notes";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { checkMentorAccess } from "@/lib/supabase/elemental-mentor-access";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Data for /hackathon/elemental/team-notes/[teamId] (Linear HAC-116). Every
 * read and write runs with the admin client, only after resolveTeamNotesViewer
 * has said who the person is: staff (the team boards' check: Host, Safety,
 * Helper or Mentor on Discord, or a site admin) or a student whose own paid
 * sign-up is on this team.
 */

export type TeamNotesViewer =
  | { role: "staff"; userId: string; authorName: string }
  | { role: "team"; userId: string };

export type TeamNotesDeps = {
  /** The team's name when it is a team of this event, else null. */
  teamName: (teamId: string) => Promise<string | null>;
  /** Host, Safety, Helper, Mentor or site admin (never a student or a judge alone). */
  isStaff: (user: User) => Promise<boolean>;
  /** The user's own paid sign-up for this event is on this team (by account or by its Discord). */
  isMember: (user: User, teamId: string) => Promise<boolean>;
};

const DISCORD_ID = /^\d{5,25}$/;

export const defaultTeamNotesDeps: TeamNotesDeps = {
  async teamName(teamId) {
    const { data, error } = await createAdminClient()
      .from("hackathon_event_teams")
      .select("name")
      .eq("id", teamId)
      .eq("event_slug", ELEMENTAL.slug)
      .maybeSingle();
    if (error) throw error;
    return (data as { name: string } | null)?.name ?? null;
  },
  async isStaff(user) {
    return (await checkMentorAccess(user, ELEMENTAL_EVENT_EDITION)).ok;
  },
  async isMember(user, teamId) {
    const discordId = extractDiscordIdentity(user)?.userId ?? null;
    const match = [`user_id.eq.${user.id}`];
    if (discordId && DISCORD_ID.test(discordId)) match.push(`discord_user_id.eq.${discordId}`);
    const { data, error } = await createAdminClient()
      .from("hackathon_event_registrations")
      .select("id")
      .eq("event_slug", ELEMENTAL.slug)
      .eq("status", "paid")
      .eq("team_id", teamId)
      .or(match.join(","))
      .limit(1);
    if (error) throw error;
    return Boolean(data?.length);
  },
};

/**
 * Who this person is on this team's notes page, or null (the page shows a
 * 404). Signed out, anonymous, a bad id, a team of another event, another
 * team's student: null. Staff win over membership (staff are never on a team).
 */
export async function resolveTeamNotesViewer(
  user: User | null,
  teamId: string,
  deps: TeamNotesDeps = defaultTeamNotesDeps,
): Promise<{ viewer: TeamNotesViewer; teamName: string } | null> {
  const signedIn = Boolean(user && !user.is_anonymous);
  if (!user || !signedIn || !isTeamId(teamId)) return null;
  const teamName = await deps.teamName(teamId);
  if (teamName === null) return null;
  const staff = await deps.isStaff(user);
  const member = staff ? false : await deps.isMember(user, teamId);
  const role: TeamNotesRole | null = decideTeamNotesRole({ signedIn, teamExists: true, staff, member });
  if (role === "staff") return { viewer: { role, userId: user.id, authorName: staffDisplayName(user) }, teamName };
  if (role === "team") return { viewer: { role, userId: user.id }, teamName };
  return null;
}

export type TeamNote = { id: string; body: string; createdAt: string; authorName: string | null };

export type TeamNotesData = {
  notes: TeamNote[];
  onsite: { average: number | null; count: number };
  /** The staff viewer's own estimate; always null for the team view. */
  yourScore: number | null;
};

type NoteRow = { id: string; body: string; created_at: string; author_name: string };
type ScoreRow = { staff_user_id: string; score: number };

/** Every note (newest first) and the onsite average. The team view never gets staff names or who set which value. */
export async function loadTeamNotes(teamId: string, viewer: TeamNotesViewer): Promise<TeamNotesData> {
  const admin = createAdminClient();
  const [notes, scores] = await Promise.all([
    admin
      .from("elemental_team_notes")
      .select("id, body, created_at, author_name")
      .eq("hackathon_team_id", teamId)
      .order("created_at", { ascending: false })
      .limit(200),
    admin.from("elemental_team_onsite_scores").select("staff_user_id, score").eq("hackathon_team_id", teamId),
  ]);
  if (notes.error) throw notes.error;
  if (scores.error) throw scores.error;
  const scoreRows = (scores.data ?? []) as ScoreRow[];
  const staff = viewer.role === "staff";
  return {
    notes: ((notes.data ?? []) as NoteRow[]).map((n) => ({
      id: n.id,
      body: n.body,
      createdAt: n.created_at,
      authorName: staff ? n.author_name : null,
    })),
    onsite: onsiteSummary(scoreRows.map((s) => s.score)),
    yourScore: staff ? (scoreRows.find((s) => s.staff_user_id === viewer.userId)?.score ?? null) : null,
  };
}

export async function addTeamNote(teamId: string, author: { userId: string; authorName: string }, body: string): Promise<void> {
  const { error } = await createAdminClient().from("elemental_team_notes").insert({
    event_slug: ELEMENTAL.slug,
    hackathon_team_id: teamId,
    author_user_id: author.userId,
    author_name: author.authorName,
    body,
  });
  if (error) throw error;
}

/** One value per staff member per team: setting it again replaces the old one. */
export async function setOnsiteScore(teamId: string, staffUserId: string, score: number): Promise<void> {
  const { error } = await createAdminClient()
    .from("elemental_team_onsite_scores")
    .upsert(
      { hackathon_team_id: teamId, staff_user_id: staffUserId, event_slug: ELEMENTAL.slug, score, updated_at: new Date().toISOString() },
      { onConflict: "hackathon_team_id,staff_user_id" },
    );
  if (error) throw error;
}
