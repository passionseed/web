import { createHmac } from "node:crypto";

import { mergeSessions, parseOverrideRow, SESSIONS, type SessionClip, type SessionOverride, type SessionLink, type SessionSource, type SpeakerSession } from "@/lib/elemental/web/sessions";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { bangkokDay } from "@/lib/elemental/core/time";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

/**
 * Database side of the Elemental speaker sessions (HAC-120). Every read and
 * write uses the service role; callers check who is asking first (the admin
 * page with requireAdmin, the redirect with supabase.auth.getUser()).
 * Before migration 20261207210000 is pushed the tables are missing: reads
 * fall back to the seed and view records are skipped, one log line each.
 */

export const SESSIONS_MIGRATION = "20261207210000_elemental_session_views.sql";

function logCode(error: unknown): string {
  const e = error as { code?: string; name?: string } | null;
  return e?.code ?? e?.name ?? "error";
}

/** The sessions with staff's saved links on top. Never throws: the seed on any error. */
export async function loadSessions(): Promise<{ sessions: SpeakerSession[]; stored: boolean }> {
  try {
    const db = createAdminClient();
    const { data, error } = await db.from("elemental_session_links").select("session_id, speaker, full_url, shorts_url, clips");
    if (error) throw error;
    const overrides = (Array.isArray(data) ? data : []).map(parseOverrideRow).filter((o): o is SessionOverride => o !== null);
    return { sessions: mergeSessions(overrides), stored: true };
  } catch (error) {
    console.error(`[elemental-sessions] links read failed (${logCode(error)}); using the seed`);
    return { sessions: [...SESSIONS], stored: false };
  }
}

export interface SessionSave {
  sessionId: string;
  speaker: string | null;
  fullUrl: string | null;
  shortsUrl: string | null;
  clips: SessionClip[] | null;
  staffUserId: string;
}

/** Saves staff's values for one session (validated by the caller). Throws on a database error. */
export async function saveSessionLinks(input: SessionSave): Promise<void> {
  const db = createAdminClient();
  const { error } = await db.from("elemental_session_links").upsert(
    {
      session_id: input.sessionId,
      speaker: input.speaker,
      full_url: input.fullUrl,
      shorts_url: input.shortsUrl,
      clips: input.clips,
      updated_by: input.staffUserId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "session_id" }
  );
  if (error) throw error;
}

export interface SessionViewer {
  userId: string;
  teamId: string | null;
}

/**
 * The signed-in browser's user and Elemental team, resolved on the server
 * (supabase.auth.getUser(), then elemental_members by Discord id). Null when
 * signed out. A team read error keeps the user with no team.
 */
export async function sessionViewer(edition: string = ELEMENTAL_EVENT_EDITION): Promise<SessionViewer | null> {
  let userId: string;
  let discordUserId: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    userId = user.id;
    discordUserId = extractDiscordIdentity(user)?.userId ?? null;
  } catch {
    return null;
  }
  if (!discordUserId) return { userId, teamId: null };
  try {
    const db = createAdminClient();
    const { data, error } = await db
      .from("elemental_members")
      .select("team_id")
      .eq("edition", edition)
      .eq("discord_user_id", discordUserId)
      .maybeSingle();
    if (error) throw error;
    const teamId = (data as { team_id?: unknown } | null)?.team_id;
    return { userId, teamId: typeof teamId === "string" ? teamId : null };
  } catch (error) {
    console.error(`[elemental-sessions] team read failed (${logCode(error)})`);
    return { userId, teamId: null };
  }
}

/**
 * A signed-out visitor's hash for one Bangkok day: HMAC-SHA256 of the day,
 * IP and user agent, keyed by a server secret, so it can't be reversed or
 * joined across days. Null when no secret is set (the open is then not stored).
 */
export function visitorHash(ip: string, userAgent: string, now: Date, secret: string | undefined): string | null {
  if (!secret) return null;
  return createHmac("sha256", secret).update(`${bangkokDay(now)}|${ip}|${userAgent}`).digest("hex");
}

export interface ViewRecord {
  session: SpeakerSession;
  link: SessionLink;
  source: SessionSource;
  viewer: SessionViewer | null;
  visitorHash: string | null;
  edition?: string;
}

/** Records one open. Never throws: a failed record must not block the redirect. */
export async function recordSessionView(input: ViewRecord): Promise<boolean> {
  if (!input.viewer && !input.visitorHash) return false;
  try {
    const db = createAdminClient();
    const { error } = await db.rpc("elemental_session_view_record", {
      p_session_id: input.session.id,
      p_link_key: input.link.key,
      p_link_kind: input.link.kind,
      p_source: input.source,
      p_target_url: input.link.url,
      p_user_id: input.viewer?.userId ?? null,
      p_team_id: input.viewer?.teamId ?? null,
      p_edition: input.viewer ? (input.edition ?? ELEMENTAL_EVENT_EDITION) : null,
      p_visitor_hash: input.viewer ? null : input.visitorHash,
    });
    if (error) throw error;
    return true;
  } catch (error) {
    console.error(`[elemental-sessions] view not recorded (${logCode(error)})`);
    return false;
  }
}

export interface LinkTotals {
  sessionId: string;
  linkKey: string;
  /** Distinct signed-in students. */
  students: number;
  /** Distinct teams among them. */
  teams: number;
  /** Signed-out opens (anonymous daily visitors). */
  anonymous: number;
  /** Every counted open, signed in or not. */
  opens: number;
  bySource: Partial<Record<SessionSource, number>>;
}

/** Totals per session link for the admin page. Counts only: no person. Null when the table is missing. */
export async function loadViewTotals(): Promise<LinkTotals[] | null> {
  try {
    const db = createAdminClient();
    const { data, error } = await db
      .from("elemental_session_views")
      .select("session_id, link_key, source, user_id, team_id, opens")
      .limit(20000);
    if (error) throw error;
    const byLink = new Map<string, { t: LinkTotals; users: Set<string>; teams: Set<string> }>();
    for (const r of (Array.isArray(data) ? data : []) as Record<string, unknown>[]) {
      const key = `${r.session_id}|${r.link_key}`;
      let entry = byLink.get(key);
      if (!entry) {
        entry = {
          t: { sessionId: String(r.session_id), linkKey: String(r.link_key), students: 0, teams: 0, anonymous: 0, opens: 0, bySource: {} },
          users: new Set(),
          teams: new Set(),
        };
        byLink.set(key, entry);
      }
      const opens = typeof r.opens === "number" ? r.opens : 1;
      entry.t.opens += opens;
      const source = String(r.source) as SessionSource;
      entry.t.bySource[source] = (entry.t.bySource[source] ?? 0) + opens;
      if (typeof r.user_id === "string") entry.users.add(r.user_id);
      else entry.t.anonymous += opens;
      if (typeof r.team_id === "string") entry.teams.add(r.team_id);
    }
    return [...byLink.values()].map(({ t, users, teams }) => ({ ...t, students: users.size, teams: teams.size }));
  } catch (error) {
    console.error(`[elemental-sessions] totals read failed (${logCode(error)})`);
    return null;
  }
}
