/**
 * Elemental speaker sessions (HAC-120): one record per live session, with the
 * speaker, the full recording, the short clips and the Shorts playlist, in
 * one place on Island learn, the calendar and the Discord `learn` channel.
 *
 * The seed below holds only facts already in the repo: each session's
 * day, title and short clips come from the guidebook's WORKSHOPS
 * (lib/hackathon/elemental/guidebook.ts), the Shorts playlist from
 * LESSON_GROUPS (./lessons.ts). A link nobody has yet is null, an empty slot
 * staff fill from /admin/hackathon/elemental/sessions; the saved values live
 * in elemental_session_links and win over the seed (mergeSessions).
 *
 * Every outbound link goes through the tracked redirect
 * /hackathon/elemental/go/<session>/<link>?src=..., which only ever sends
 * people to a URL in this registry (resolveSessionLink): never an open
 * redirect. Pure, no imports beyond static data, so pages, routes and tests
 * share it.
 */

import { WORKSHOPS } from "@/lib/hackathon/elemental/guidebook";

import { LESSON_GROUPS } from "./lessons";

export const SESSION_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
/** A link key: "full", "shorts" or "clip-<n>" (n from 1). */
export const LINK_KEY_PATTERN = /^(full|shorts|clip-[1-9][0-9]?)$/;
export const CLIPS_MAX = 20;
/** The tracked redirect, under /hackathon so signed-out visitors from Discord are not sent to sign in. */
export const TRACKED_PREFIX = "/hackathon/elemental/go";
export const SESSION_SOURCES = ["island", "calendar", "discord", "link"] as const;
export type SessionSource = (typeof SESSION_SOURCES)[number];
export type SessionLinkKind = "full" | "clip" | "shorts";

export interface SessionClip {
  title: string;
  url: string;
}

export interface SpeakerSession {
  id: string;
  /** Bangkok day "YYYY-MM-DD" and start "HH:MM", as the calendar has them. */
  date: string;
  time: string;
  /** Short Thai day label, as the guidebook writes it ("ส. 5 ธ.ค. · 10:00"). */
  when: string;
  title: string;
  /** The speaker's credit name, or null until staff fill it in. */
  speaker: string | null;
  fullUrl: string | null;
  clips: readonly SessionClip[];
  shortsUrl: string | null;
}

/** What staff saved for one session. A null field keeps the seed's value. */
export interface SessionOverride {
  sessionId: string;
  speaker: string | null;
  fullUrl: string | null;
  shortsUrl: string | null;
  /** null keeps the seed's clips; [] clears them. */
  clips: SessionClip[] | null;
}

export interface SessionLink {
  key: string;
  kind: SessionLinkKind;
  label: string;
  url: string;
}

function workshop(when: string) {
  const found = WORKSHOPS.items.find((w) => w.when === when);
  return found ?? null;
}

function clipsOf(when: string): SessionClip[] {
  const recordings = (workshop(when) as { recordings?: readonly { title: string; url: string }[] } | null)?.recordings ?? [];
  return recordings.map((r) => ({ title: r.title, url: r.url }));
}

function shortsOf(when: string): string | null {
  return LESSON_GROUPS.find((g) => g.when === when)?.shortsPlaylist ?? null;
}

function seed(id: string, date: string, time: string, when: string, speaker: string | null, fallbackTitle?: string): SpeakerSession {
  return {
    id,
    date,
    time,
    when,
    title: workshop(when)?.title ?? fallbackTitle ?? id,
    speaker,
    fullUrl: null,
    clips: clipsOf(when),
    shortsUrl: shortsOf(when),
  };
}

/**
 * The live sessions in the guidebook. Speaker credits as the programme
 * already prints them: the two Saturday workshops and the pitching one from
 * the schedule's whoTh (components/hackathon/poster/elemental/facts.ts), EnLAW
 * from the guidebook (the speaker's full name is not confirmed, so the
 * foundation is credited), and the Chiang Mai talk and the Mekong School Q&A
 * from the guidebook's speaker Q&A list. A session whose workshop has no
 * recordings yet has no links, so the bot's learn channel skips it until they
 * land; the fallback title covers the board until then.
 * Never rename an id once views are recorded: views are keyed by it.
 */
export const SESSIONS: readonly SpeakerSession[] = [
  seed("research-2026-12-05", "2026-12-05", "10:00", "ส. 5 ธ.ค. · 10:00", "พี่เปา"),
  seed("build-2026-12-05", "2026-12-05", "19:00", "ส. 5 ธ.ค. · 19:00", "เศรษฐ์ฐคุณ อมรรัตนศิริ"),
  seed("enlaw-2026-12-06", "2026-12-06", "10:30", "อา. 6 ธ.ค. · 10:30", "มูลนิธินิติธรรมสิ่งแวดล้อม (EnLAW)"),
  seed("chiangmai-2026-12-06", "2026-12-06", "16:30", "อา. 6 ธ.ค. · 16:30", "ปริศนา พรหมมา (สภาลมหายใจเชียงใหม่)"),
  seed("mekong-2026-12-07", "2026-12-07", "10:00", "จ. 7 ธ.ค. · 10:00", "มาลี พัฒนประสิทธิ์พร (โฮงเฮียนแม่น้ำของ)", "Q&A กับโฮงเฮียนแม่น้ำของ"),
  seed("pitching-2026-12-07", "2026-12-07", "19:00", "จ. 7 ธ.ค. · 19:00", "DooDee Future"),
];

const LINK_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "drive.google.com",
  "docs.google.com",
]);

/** A link staff may save: https on YouTube or Google Drive, at most 500 characters. Null otherwise. */
export function cleanSessionUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > 500) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !LINK_HOSTS.has(url.hostname) || url.port || url.username || url.password) return null;
  return url.toString();
}

/** A speaker credit: trimmed, one line, at most 120 characters. Null when empty. */
export function cleanSpeaker(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.replace(/\s+/g, " ").trim();
  return value ? value.slice(0, 120) : null;
}

/**
 * The admin form's clip box: one clip per line, "title | url" or just "url".
 * Returns the clips and how many lines were refused (bad link or over the cap).
 */
export function parseClipLines(raw: string): { clips: SessionClip[]; refused: number } {
  const clips: SessionClip[] = [];
  let refused = 0;
  for (const line of raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const bar = line.lastIndexOf("|");
    const title = bar >= 0 ? line.slice(0, bar).trim() : "";
    const url = cleanSessionUrl(bar >= 0 ? line.slice(bar + 1) : line);
    if (!url || clips.length >= CLIPS_MAX) {
      refused += 1;
      continue;
    }
    clips.push({ title: title.slice(0, 160) || `คลิป ${clips.length + 1}`, url });
  }
  return { clips, refused };
}

/** The clip box's text for a session: what parseClipLines reads back. */
export function clipLines(clips: readonly SessionClip[]): string {
  return clips.map((c) => `${c.title} | ${c.url}`).join("\n");
}

/** A stored override row (elemental_session_links), or null when it is not one. */
export function parseOverrideRow(row: unknown): SessionOverride | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  if (typeof r.session_id !== "string" || !SESSION_ID_PATTERN.test(r.session_id)) return null;
  let clips: SessionClip[] | null = null;
  if (Array.isArray(r.clips)) {
    clips = [];
    for (const c of r.clips) {
      const url = cleanSessionUrl((c as { url?: unknown } | null)?.url);
      const title = (c as { title?: unknown } | null)?.title;
      if (url && clips.length < CLIPS_MAX) clips.push({ title: typeof title === "string" && title.trim() ? title.trim() : `คลิป ${clips.length + 1}`, url });
    }
  }
  return {
    sessionId: r.session_id,
    speaker: cleanSpeaker(r.speaker),
    fullUrl: cleanSessionUrl(r.full_url),
    shortsUrl: cleanSessionUrl(r.shorts_url),
    clips,
  };
}

/** The seed with staff's saved values on top. Overrides for unknown sessions are ignored. */
export function mergeSessions(overrides: readonly SessionOverride[], sessions: readonly SpeakerSession[] = SESSIONS): SpeakerSession[] {
  const byId = new Map(overrides.map((o) => [o.sessionId, o]));
  return sessions.map((s) => {
    const o = byId.get(s.id);
    if (!o) return s;
    return {
      ...s,
      speaker: o.speaker ?? s.speaker,
      fullUrl: o.fullUrl ?? s.fullUrl,
      shortsUrl: o.shortsUrl ?? s.shortsUrl,
      clips: o.clips ?? s.clips,
    };
  });
}

/** Every link a session has, in display order: full recording, clips, Shorts. */
export function sessionLinks(session: SpeakerSession): SessionLink[] {
  const links: SessionLink[] = [];
  if (session.fullUrl) links.push({ key: "full", kind: "full", label: "คลิปเต็ม", url: session.fullUrl });
  session.clips.forEach((c, i) => links.push({ key: `clip-${i + 1}`, kind: "clip", label: c.title, url: c.url }));
  if (session.shortsUrl) links.push({ key: "shorts", kind: "shorts", label: "Shorts", url: session.shortsUrl });
  return links;
}

/**
 * The link a tracked redirect may send to: only a URL in the registry, by
 * session id and link key. Null for anything else (unknown session, unknown
 * or empty key), so the redirect can never be pointed at another site.
 */
export function resolveSessionLink(
  sessions: readonly SpeakerSession[],
  sessionId: unknown,
  key: unknown
): { session: SpeakerSession; link: SessionLink } | null {
  if (typeof sessionId !== "string" || typeof key !== "string") return null;
  const id = sessionId.trim().toLowerCase();
  const k = key.trim().toLowerCase();
  if (!SESSION_ID_PATTERN.test(id) || !LINK_KEY_PATTERN.test(k)) return null;
  const session = sessions.find((s) => s.id === id);
  if (!session) return null;
  const link = sessionLinks(session).find((l) => l.key === k);
  if (!link || !cleanSessionUrl(link.url)) return null;
  return { session, link };
}

/** ?src= as stored: island, calendar or discord; anything else is "link". */
export function parseSessionSource(raw: unknown): SessionSource {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return (SESSION_SOURCES as readonly string[]).includes(v) ? (v as SessionSource) : "link";
}

/** The tracked path of one link, from the site root. */
export function trackedPath(sessionId: string, key: string, source: SessionSource): string {
  return `${TRACKED_PREFIX}/${encodeURIComponent(sessionId)}/${encodeURIComponent(key)}?src=${source}`;
}

/** The anchor of a session on Island learn, so the calendar can link straight to it. */
export function sessionAnchor(sessionId: string): string {
  return `session-${sessionId}`;
}

/** The session that starts at this calendar slot (Bangkok day and "HH:MM"), if any. */
export function sessionAt(sessions: readonly SpeakerSession[], date: string, time: string | null): SpeakerSession | null {
  if (!time) return null;
  return sessions.find((s) => s.date === date && s.time === time.slice(0, 5)) ?? null;
}

/** One session as the bot's feed sends it: link keys and labels, never target URLs. */
export interface SessionFeedItem {
  id: string;
  when: string;
  title: string;
  speaker: string | null;
  links: { key: string; kind: SessionLinkKind; label: string }[];
}

export function sessionFeed(sessions: readonly SpeakerSession[]): SessionFeedItem[] {
  return sessions.map((s) => ({
    id: s.id,
    when: s.when,
    title: s.title,
    speaker: s.speaker,
    links: sessionLinks(s).map(({ key, kind, label }) => ({ key, kind, label })),
  }));
}
