import "server-only";

import { buildStandings, type Contact, type Standing, type StandingInput, type TalkSlot } from "@/lib/hackathon/elemental/team-standings";
import { ELEMENTAL_EVENT_EDITION, getElementalPublicIsland } from "@/lib/supabase/elemental";
import { chunk, type Db } from "@/lib/supabase/elemental-boards";
import { loadAllTeamEvidence } from "@/lib/supabase/elemental-team-evidence";
import { createAdminClient } from "@/utils/supabase/admin";

const PAGE = 1000;
const MAX_ROWS = 50_000;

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
type NoteRow = { hackathon_team_id: string; author_user_id: string; author_name: string; created_at: string };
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

/** Note and memo authors per web team (never the text). */
async function loadNoteAuthors(db: Db, ids: string[]): Promise<NoteRow[]> {
  const tables = ["elemental_team_notes", "elemental_team_memos"] as const;
  const lists = await Promise.all(
    tables.map((table) =>
      allRows<NoteRow>((from, to) =>
        db.from(table).select("hackathon_team_id, author_user_id, author_name, created_at").in("hackathon_team_id", ids).order("id").range(from, to),
      ),
    ),
  );
  return lists.flat();
}

/** Every live mentor talk (pending, accepted or done) per island team, with the mentor's name and Discord id. */
async function loadTalks(db: Db, islandIds: string[]): Promise<{ talks: TalkRow[]; mentors: Map<string, MentorRow> }> {
  const talks: TalkRow[] = [];
  for (const batch of chunk(islandIds, 100)) {
    const rows = await allRows<TalkRow>((from, to) =>
      db
        .from("mentor_bookings")
        .select("elemental_team_id, mentor_id, slot_datetime, duration_minutes, status")
        .in("elemental_team_id", batch)
        .in("status", ["pending", "confirmed", "completed"])
        .order("id")
        .range(from, to),
    );
    talks.push(...rows);
  }
  const mentorIds = [...new Set(talks.map((t) => t.mentor_id))];
  const mentors = new Map<string, MentorRow>();
  for (const batch of chunk(mentorIds, 100)) {
    const { data, error } = await db.from("mentor_profiles").select("id, full_name, nickname, discord_user_id").in("id", batch);
    if (error) throw error;
    for (const m of (data ?? []) as MentorRow[]) mentors.set(m.id, m);
  }
  return { talks, mentors };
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
 * to and the ones they scored. Null on any error; logs codes only.
 */
export async function loadTeamStandings(now: Date = new Date(), viewer: StandingsViewer | null = null): Promise<Standing[] | null> {
  try {
    const db = createAdminClient();
    const [all, island] = await Promise.all([
      loadAllTeamEvidence({ edition: ELEMENTAL_EVENT_EDITION, audience: "mentor", now }),
      getElementalPublicIsland(ELEMENTAL_EVENT_EDITION),
    ]);
    const countedOfSlot = new Map((island?.plots ?? []).map((p) => [p.slot, p.counted]));
    const ids = [...new Set(all.map((t) => t.team.hackathonTeamId).filter((id): id is string => Boolean(id)))];
    const [scores, notes, { talks, mentors }] = await Promise.all([
      ids.length ? loadScores(db, ids) : Promise.resolve([]),
      ids.length ? loadNoteAuthors(db, ids) : Promise.resolve([]),
      all.length ? loadTalks(db, all.map((t) => t.team.id)) : Promise.resolve({ talks: [], mentors: new Map<string, MentorRow>() }),
    ]);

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
      addContact(map, `note:${n.author_user_id}`, { name: n.author_name, kind: "note", at: Date.parse(n.created_at), mine: viewer?.userId === n.author_user_id });
      noteContacts.set(n.hackathon_team_id, map);
    }
    // A talk counts as "talked" once an accepted talk has started; pending or accepted talks not yet ended are listed as slots.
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
      if (t.status !== "pending" && at <= nowMs) {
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
      };
    });
    return buildStandings(inputs, now.getTime());
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.name : "unknown");
    console.error("[elemental standings] load failed", { code });
    return null;
  }
}
