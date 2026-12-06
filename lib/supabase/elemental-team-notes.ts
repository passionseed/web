import "server-only";

import type { User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  decideTeamNotesRole,
  isTeamId,
  isTeamVisible,
  onsiteSummary,
  staffDisplayName,
  teamNotesHref,
  unreadCount,
  type NoteKind,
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

export type TeamNote = { id: string; kind: NoteKind; body: string; createdAt: string; authorName: string | null };

export type TeamNotesData = {
  notes: TeamNote[];
  onsite: { average: number | null; count: number };
  /** The staff viewer's own estimate; always null for the team view. */
  yourScore: number | null;
};

type NoteRow = { id: string; kind: string; body: string; created_at: string; author_name: string };
type ScoreRow = { staff_user_id: string; score: number };

/**
 * The notes (newest first) and the onsite average. Staff get every note with
 * its kind and author. The team gets team notes only: the query asks for
 * kind = 'team', and isTeamVisible checks every row again, so a memo cannot
 * reach a student even if the query changed. The team view never gets staff
 * names or who set which value.
 */
export async function loadTeamNotes(teamId: string, viewer: TeamNotesViewer): Promise<TeamNotesData> {
  const admin = createAdminClient();
  const staff = viewer.role === "staff";
  let notesQuery = admin
    .from("elemental_team_notes")
    .select("id, kind, body, created_at, author_name")
    .eq("hackathon_team_id", teamId);
  if (!staff) notesQuery = notesQuery.eq("kind", "team");
  const [notes, scores] = await Promise.all([
    notesQuery.order("created_at", { ascending: false }).limit(200),
    admin.from("elemental_team_onsite_scores").select("staff_user_id, score").eq("hackathon_team_id", teamId),
  ]);
  if (notes.error) throw notes.error;
  if (scores.error) throw scores.error;
  const scoreRows = (scores.data ?? []) as ScoreRow[];
  const rows = ((notes.data ?? []) as NoteRow[]).filter((n) => staff || isTeamVisible(n));
  return {
    notes: rows.map((n) => ({
      id: n.id,
      // Anything that is not exactly "team" is shown to staff as a memo.
      kind: n.kind === "team" ? "team" : "memo",
      body: n.body,
      createdAt: n.created_at,
      authorName: staff ? n.author_name : null,
    })),
    onsite: onsiteSummary(scoreRows.map((s) => s.score)),
    yourScore: staff ? (scoreRows.find((s) => s.staff_user_id === viewer.userId)?.score ?? null) : null,
  };
}

export async function addTeamNote(
  teamId: string,
  author: { userId: string; authorName: string },
  body: string,
  kind: NoteKind,
): Promise<void> {
  const { error } = await createAdminClient().from("elemental_team_notes").insert({
    event_slug: ELEMENTAL.slug,
    hackathon_team_id: teamId,
    author_user_id: author.userId,
    author_name: author.authorName,
    body,
    kind,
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

/**
 * A team member opened their notes page and saw every team note up to
 * `seenUpTo` (the newest one the page showed, not "now", so a note written
 * while the page loaded still counts as unread). Only ever moves forward: an
 * older page load finishing late never sets it back.
 */
export async function markTeamNotesRead(teamId: string, userId: string, seenUpTo: string): Promise<void> {
  const seen = Date.parse(seenUpTo);
  if (!Number.isFinite(seen)) return;
  const admin = createAdminClient();
  const current = await admin
    .from("elemental_team_note_reads")
    .select("last_read_at")
    .eq("hackathon_team_id", teamId)
    .eq("user_id", userId)
    .maybeSingle();
  if (current.error) throw current.error;
  const before = Date.parse((current.data as { last_read_at: string } | null)?.last_read_at ?? "");
  if (Number.isFinite(before) && before >= seen) return;
  const { error } = await admin
    .from("elemental_team_note_reads")
    .upsert(
      { hackathon_team_id: teamId, user_id: userId, last_read_at: new Date(seen).toISOString() },
      { onConflict: "hackathon_team_id,user_id" },
    );
  if (error) throw error;
}

/** What the whiteboard dot may know: a count and a link. Never a note's text, kind or author. */
export type TeamNotesUnread = { unread: number; href: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The web team (hackathon_event_teams.id) whose Elemental team board this is, or null. */
async function teamOfBoard(boardId: string): Promise<string | null> {
  const admin = createAdminClient();
  const board = await admin
    .from("elemental_boards")
    .select("team_id")
    .eq("board_id", boardId)
    .eq("edition", ELEMENTAL_EVENT_EDITION)
    .not("team_id", "is", null)
    .limit(1)
    .maybeSingle();
  if (board.error) throw board.error;
  const elementalTeamId = (board.data as { team_id: string | null } | null)?.team_id;
  if (!elementalTeamId) return null;
  const team = await admin.from("elemental_teams").select("hackathon_team_id").eq("id", elementalTeamId).maybeSingle();
  if (team.error) throw team.error;
  return (team.data as { hackathon_team_id: string | null } | null)?.hackathon_team_id ?? null;
}

/**
 * The unread dot on a team's whiteboard: how many team notes the signed-in
 * student has not seen yet. Null for anyone who is not on this board's team
 * (staff included, they read the notes page itself), for a board that is not
 * an Elemental team board, and for a bad id. Counts kind = 'team' only.
 */
export async function loadTeamNotesUnreadForBoard(
  user: User | null,
  boardId: string,
  deps: TeamNotesDeps = defaultTeamNotesDeps,
): Promise<TeamNotesUnread | null> {
  if (!user || user.is_anonymous || !UUID.test(boardId)) return null;
  const teamId = await teamOfBoard(boardId);
  if (!teamId) return null;
  const found = await resolveTeamNotesViewer(user, teamId, deps);
  if (found?.viewer.role !== "team") return null;
  const admin = createAdminClient();
  const [notes, read] = await Promise.all([
    admin
      .from("elemental_team_notes")
      .select("kind, created_at")
      .eq("hackathon_team_id", teamId)
      .eq("kind", "team")
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("elemental_team_note_reads")
      .select("last_read_at")
      .eq("hackathon_team_id", teamId)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (notes.error) throw notes.error;
  if (read.error) throw read.error;
  const times = ((notes.data ?? []) as { kind: string; created_at: string }[]).filter(isTeamVisible).map((n) => n.created_at);
  const lastReadAt = (read.data as { last_read_at: string } | null)?.last_read_at ?? null;
  return { unread: unreadCount(times, lastReadAt), href: teamNotesHref(teamId) };
}
