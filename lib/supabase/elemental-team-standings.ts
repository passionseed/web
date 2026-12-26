import "server-only";

import { buildStandings, type Contact, type Standing, type StandingInput, type TalkSlot } from "@/lib/hackathon/elemental/team-standings";
import { ELEMENTAL_EVENT_EDITION, getElementalPublicIsland } from "@/lib/supabase/elemental";
import { chunk, loadLiveTeams, type Db } from "@/lib/supabase/elemental-boards";
import { loadAllTeamEvidence } from "@/lib/supabase/elemental-team-evidence";
import { loadNoteAuthorsForStaff } from "@/lib/supabase/elemental-team-notes";
import { createAdminClient } from "@/utils/supabase/admin";

const PAGE = 1000;
const MAX_ROWS = 50_000;

/**
 * The mentor_bookings statuses that count as a live talk. The enum
 * (mentor_booking_status) is pending, confirmed, cancelled: asking for any
 * other value fails the whole query (22P02), so a test pins this list to the
 * migration.
 */
export const LIVE_TALK_STATUSES = ["pending", "confirmed"] as const;

/** What the overview could not load: the teams still show, with a notice. */
export type StandingsGap = "talks" | "notes";
export type StandingsLoad = { rows: Standing[]; gaps: StandingsGap[] };

/** Who is looking: their auth user id and, when signed in with Discord, their Discord id. */
export type StandingsViewer = { userId: string; discordId: string | null };

/** Every row of a query, a page at a time: PostgREST caps a read at 1,000 rows. */
async function allRows<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

type ScoreRow = { hackathon_team_id: string; staff_user_id: string; score: number };
type TalkRow = { elemental_team_id: string; mentor_id: string; slot_datetime: string; duration_minutes: number | null; status: string };
type MentorRow = { id: string; full_name: string | null; nickname: string | null; discord_user_id: string | null };

async function loadScores(db: Db, ids: string[]): Promise<ScoreRow[]> {
  return allRows<ScoreRow>((from, to) =>
    db
      .from("elemental_team_onsite_scores")
      .select("hackathon_team_id, staff_user_id, score")
      .in("hackathon_team_id", ids)
      .order("hackathon_team_id")
      .order("staff_user_id")
      .range(from, to),
  );
}

type Talks = { talks: TalkRow[]; mentors: Map<string, MentorRow> };

/** Every live mentor talk (LIVE_TALK_STATUSES) per island team, with the mentor's name and Discord id. Batches run in parallel. */
async function loadTalks(db: Db, islandIds: string[]): Promise<Talks> {
  const talks = (
    await Promise.all(
      chunk(islandIds, 100).map((batch) =>
        allRows<TalkRow>((from, to) =>
          db
            .from("mentor_bookings")
            .select("elemental_team_id, mentor_id, slot_datetime, duration_minutes, status")
            .in("elemental_team_id", batch)
            .in("status", [...LIVE_TALK_STATUSES])
            .order("id")
            .range(from, to),
        ),
      ),
    )
  ).flat();
  const mentorIds = [...new Set(talks.map((t) => t.mentor_id))];
  const mentors = new Map<string, MentorRow>();
  const lists = await Promise.all(
    chunk(mentorIds, 100).map(async (batch) => {
      const { data, error } = await db.from("mentor_profiles").select("id, full_name, nickname, discord_user_id").in("id", batch);
      if (error) throw error;
      return (data ?? []) as MentorRow[];
    }),
  );
  for (const m of lists.flat()) mentors.set(m.id, m);
  return { talks, mentors };
}

/** A side source that may fail without blanking the overview: logs the code, records the gap, returns the fallback. */
async function orGap<T>(gap: StandingsGap, gaps: StandingsGap[], fallback: T, load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.name : "unknown");
    console.error("[elemental standings] side load failed", { gap, code });
    gaps.push(gap);
    return fallback;
  }
}

/**
 * Island team ids invited to the Demo Day (elemental_teams.demo_day_invited_at).
 * Empty on error, so the page still loads before the column exists; logs the code only.
 */
async function loadDemoDayTeams(db: Db): Promise<Set<string>> {
  const { data, error } = await db.from("elemental_teams").select("id").eq("edition", ELEMENTAL_EVENT_EDITION).not("demo_day_invited_at", "is", null);
  if (error) {
    console.error("[elemental standings] demo day teams failed", { code: (error as { code?: string }).code ?? "unknown" });
    return new Set();
  }
  return new Set(((data ?? []) as { id: string }[]).map((r) => r.id));
}

/** One contact per person and kind, keeping the latest time. */
function addContact(map: Map<string, Contact>, key: string, contact: Contact) {
  const prev = map.get(key);
  if (!prev || prev.at < contact.at) map.set(key, contact);
}

/**
 * Every live team's standing for staff (lib/hackathon/elemental/team-standings.ts).
 * Callers must have checked staff access first (checkMentorAccess): this reads
 * every team's onsite scores, note authors and mentor talks with the service
 * role. Rank uses the island's evidence count, so the order matches what
 * students see on the island. With a viewer, also marks the teams they talked
 * to and the ones they scored. Reads the live teams once, then everything
 * else in parallel. Talks and note authors may fail on their own: the teams
 * still show, and `gaps` says what is missing. Null when the teams, evidence
 * or scores fail; logs codes only.
 */
export async function loadTeamStandings(now: Date = new Date(), viewer: StandingsViewer | null = null): Promise<StandingsLoad | null> {
  try {
    const db = createAdminClient();
    const teams = await loadLiveTeams(db, ELEMENTAL_EVENT_EDITION);
    const ids = [...new Set(teams.map((t) => t.hackathonTeamId).filter((id): id is string => Boolean(id)))];
    const gaps: StandingsGap[] = [];
    const noTalks: Talks = { talks: [], mentors: new Map() };
    const [all, island, scores, notes, { talks, mentors }, demoDay] = await Promise.all([
      loadAllTeamEvidence({ edition: ELEMENTAL_EVENT_EDITION, audience: "mentor", now, teams }),
      getElementalPublicIsland(ELEMENTAL_EVENT_EDITION),
      ids.length ? loadScores(db, ids) : Promise.resolve([]),
      orGap("notes", gaps, [], () => loadNoteAuthorsForStaff(ids)),
      teams.length ? orGap("talks", gaps, noTalks, () => loadTalks(db, teams.map((t) => t.id))) : Promise.resolve(noTalks),
      loadDemoDayTeams(db),
    ]);
    const countedOfSlot = new Map((island?.plots ?? []).map((p) => [p.slot, p.counted]));

    const scoresOf = new Map<string, number[]>();
    const viewerScored = new Set<string>();
    for (const row of scores) {
      scoresOf.set(row.hackathon_team_id, [...(scoresOf.get(row.hackathon_team_id) ?? []), row.score]);
      if (viewer && row.staff_user_id === viewer.userId) viewerScored.add(row.hackathon_team_id);
    }

    // Contacts keyed by web team (notes) and island team (talks), merged per team below.
    const noteContacts = new Map<string, Map<string, Contact>>();
    for (const n of notes) {
      const map = noteContacts.get(n.hackathon_team_id) ?? new Map<string, Contact>();
      addContact(map, `${n.kind}:${n.author_user_id}`, { name: n.author_name, kind: n.kind === "team" ? "note" : "memo", at: Date.parse(n.created_at), mine: viewer?.userId === n.author_user_id });
      noteContacts.set(n.hackathon_team_id, map);
    }
    // A talk counts as "talked" once an accepted talk has ended; pending or accepted talks not yet ended are listed as slots.
    const nowMs = now.getTime();
    const talkContacts = new Map<string, Map<string, Contact>>();
    const slotsOf = new Map<string, TalkSlot[]>();
    for (const t of talks) {
      const m = mentors.get(t.mentor_id);
      const name = m?.nickname?.trim() || m?.full_name?.trim() || "เมนเทอร์";
      const mine = Boolean(viewer?.discordId && m?.discord_user_id === viewer.discordId);
      const at = Date.parse(t.slot_datetime);
      const minutes = typeof t.duration_minutes === "number" && t.duration_minutes > 0 ? t.duration_minutes : 30;
      if (!Number.isFinite(at)) continue;
      if (t.status !== "pending" && at + minutes * 60_000 <= nowMs) {
        const map = talkContacts.get(t.elemental_team_id) ?? new Map<string, Contact>();
        addContact(map, `talk:${t.mentor_id}`, { name, kind: "talk", at, mine });
        talkContacts.set(t.elemental_team_id, map);
      }
      if ((t.status === "pending" || t.status === "confirmed") && nowMs < at + minutes * 60_000) {
        slotsOf.set(t.elemental_team_id, [...(slotsOf.get(t.elemental_team_id) ?? []), { mentor: name, at, minutes, status: t.status, mine }]);
      }
    }

    const inputs: StandingInput[] = all.map(({ team, evidence }) => {
      const web = team.hackathonTeamId;
      const contacts = [...(talkContacts.get(team.id)?.values() ?? []), ...((web && noteContacts.get(web)?.values()) || [])].sort((a, b) => b.at - a.at);
      return {
        slot: team.slot,
        element: team.element,
        plot: evidence.plot,
        label: evidence.label,
        teamId: web,
        counted: countedOfSlot.get(team.slot) ?? evidence.filled,
        scores: web ? (scoresOf.get(web) ?? []) : [],
        lastEdited: evidence.lastEdited,
        boardHref: evidence.boardHref,
        contacts,
        scoredByViewer: Boolean(web && viewerScored.has(web)),
        talks: slotsOf.get(team.id) ?? [],
        demoDay: demoDay.has(team.id),
      };
    });
    return { rows: buildStandings(inputs, now.getTime()), gaps };
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.name : "unknown");
    console.error("[elemental standings] load failed", { code });
    return null;
  }
}
