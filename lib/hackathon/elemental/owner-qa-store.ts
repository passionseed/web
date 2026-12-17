import { b2 } from "@/lib/backblaze";
import { qaEndMs, type QaFeedSession } from "@/lib/elemental/core/qa";

import { parseOwnerConfirmRecord } from "./owner-confirm";
import { groupOwnerFolders, type OwnerFolder } from "./owner-admin";
import { qaPosterPath } from "./qa-posters";
import { parseOwnerQaRecord, parseQaStaffRecord, type OwnerQaRecord, type QaStaffRecord } from "./owner-qa";
import { qaStaffDefaultKey, qaStaffKey } from "./owner-qa-key";
import { ownerUploadsOpen, parseOwnerOrgMeta } from "./owner-register";
import { linkBase } from "./registration-email";

/**
 * Group Q&A sessions in the bucket, no database (Big, 2026-12-01):
 *   elemental-owners/<org>/_qa.json           { v, org, element, startsAt, minutes, savedAt }
 *                                             public by URL: nothing private in it
 *   elemental-owners/_qa-staff/<hmac>.json    { host, meetUrl, updatedAt }
 *                                             named by owner-qa-key.ts, read only here on the server;
 *                                             one per org, plus the default every org falls back to
 */

export const qaKey = (org: string) => `elemental-owners/${org}/_qa.json`;

/** Where owners log in and see their session and Meet link: the calendar entry points here. */
export const OWNER_PAGE_PATH = "/hackathon/elemental/owner";
export const ownerPageUrl = () => `${linkBase()}${OWNER_PAGE_PATH}`;

async function readJson(key: string): Promise<unknown> {
  const res = await fetch(b2.publicUrl(key), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Bucket read failed: ${res.status}`);
  return res.json().catch(() => null);
}

/** The org's session, or null when it hasn't picked one. Throws when the bucket can't be read. */
export async function loadOwnerQa(org: string): Promise<OwnerQaRecord | null> {
  return parseOwnerQaRecord(await readJson(qaKey(org)));
}

export async function saveOwnerQa(record: OwnerQaRecord): Promise<void> {
  await b2.putText(qaKey(record.org), JSON.stringify(record, null, 2));
}

/**
 * The staff's host name and Meet link for the org's session, or null when
 * staff haven't set them. A field the org's own record leaves empty comes
 * from the default (the one Meet room all owner Q&As share), but only when
 * `fallback` is true: pass false for a session students don't see (an
 * unapproved self-registered org, or mentor off), so anyone who registers an
 * org can't read the shared room.
 */
export async function loadQaStaff(org: string, { fallback: useDefault = true }: { fallback?: boolean } = {}): Promise<QaStaffRecord | null> {
  const [own, fallback] = await Promise.all([
    readJson(qaStaffKey(org)).then(parseQaStaffRecord),
    useDefault ? readJson(qaStaffDefaultKey()).then(parseQaStaffRecord).catch(() => null) : null,
  ]);
  if (!own) return fallback;
  if (!fallback) return own;
  return { host: own.host || fallback.host, meetUrl: own.meetUrl ?? fallback.meetUrl, updatedAt: own.updatedAt };
}

/** Sets the default staff fields: the Meet room (and host, if any) every session uses unless staff set its own. */
export async function saveQaStaffDefault(value: { host: string; meetUrl: string | null }, now = new Date()): Promise<QaStaffRecord> {
  const record: QaStaffRecord = { host: value.host, meetUrl: value.meetUrl, updatedAt: now.toISOString() };
  await b2.putText(qaStaffDefaultKey(), JSON.stringify(record, null, 2));
  return record;
}

export async function saveQaStaff(org: string, value: { host: string; meetUrl: string | null }, now = new Date()): Promise<QaStaffRecord> {
  const record: QaStaffRecord = { host: value.host, meetUrl: value.meetUrl, updatedAt: now.toISOString() };
  await b2.putText(qaStaffKey(org), JSON.stringify(record, null, 2));
  return record;
}

/** Removes the org's session and its staff fields (the owner turned mentor off). */
export async function deleteOwnerQa(org: string): Promise<void> {
  await b2.deleteFile(qaKey(org));
  await b2.deleteFile(qaStaffKey(org)).catch(() => undefined);
}

/** Every org folder, from one listing of elemental-owners/. */
async function listFolders(): Promise<OwnerFolder[]> {
  return groupOwnerFolders(await b2.listObjects("elemental-owners/"));
}

export type QaBoardSession = OwnerQaRecord & {
  /** The credit name on the owner's confirmation (else the registered org name, else the slug). */
  name: string;
  /**
   * Shown to students and posted on Discord: the owner still has the mentor
   * role, or staff gave the time (record.via), and a self-registered org is approved.
   */
  visible: boolean;
  /** A self-registered org staff haven't approved yet. */
  awaitingApproval: boolean;
};

/** Every session with its owner's name and whether students see it, in time order. */
export async function loadQaBoard(): Promise<QaBoardSession[]> {
  const folders = (await listFolders()).filter((f) => f.hasQa);
  const rows = await Promise.all(
    folders.map(async (f) => {
      const [record, confirm, meta] = await Promise.all([
        loadOwnerQa(f.org).catch(() => null),
        f.newestConfirmKey ? readJson(f.newestConfirmKey).then(parseOwnerConfirmRecord).catch(() => null) : null,
        f.hasMeta ? readJson(`elemental-owners/${f.org}/_org.json`).then(parseOwnerOrgMeta).catch(() => null) : null,
      ]);
      if (!record) return null;
      const approved = ownerUploadsOpen({ selfRegistered: f.hasMeta, approved: f.hasApproval });
      const row: QaBoardSession = {
        ...record,
        name: confirm?.credit?.trim() || meta?.name || record.name || f.org,
        // The owner ticked mentor, or staff gave the time (a Q&A link or the admin page).
        visible: (Boolean(confirm?.roles.mentor) || Boolean(record.via)) && approved,
        awaitingApproval: !approved,
      };
      return row;
    })
  );
  return rows.filter((r): r is QaBoardSession => r !== null).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * The sessions that block a time: only ones students see (mentor role on or
 * a time staff gave, and a self-registered org approved by staff). Anyone can self-register an
 * org, so an unapproved org's pick must not squat a slot for real owners;
 * when staff approve it, a clash shows as the admin board's overlap warning.
 */
export async function loadTakenQaSessions(): Promise<OwnerQaRecord[]> {
  return (await loadQaBoard())
    .filter((s) => s.visible)
    .map(({ v, org, element, startsAt, minutes, savedAt }) => ({ v, org, element, startsAt, minutes, savedAt }));
}

/** The board's sessions with their staff fields (admin, the bot's feed). */
export async function withQaStaff<T extends { org: string }>(sessions: readonly T[]): Promise<(T & { staff: QaStaffRecord | null })[]> {
  return Promise.all(sessions.map(async (s) => ({ ...s, staff: await loadQaStaff(s.org).catch(() => null) })));
}

/** What the Discord bot reads (the feed route): the sessions students see, with the Meet link and the org's poster, if it has one. */
export async function loadQaFeed(): Promise<QaFeedSession[]> {
  const visible = (await loadQaBoard()).filter((s) => s.visible);
  const rows = await withQaStaff(visible);
  return rows.map((s) => {
    const posterPath = qaPosterPath(s.org);
    return { org: s.org, name: s.name, element: s.element, startsAt: s.startsAt, minutes: s.minutes, meetUrl: s.staff?.meetUrl ?? null, ...(posterPath ? { posterPath } : {}) };
  });
}

/** A session on the student page. meetUrl until the session ends, and only when the page may show links (a signed-in student). */
export type StudentQaSession = Omit<QaFeedSession, "org"> & { key: string };

/** The student mentors page's Q&A list. Meet links are read for every session that hasn't ended (Big, 2026-12-06). */
export async function loadStudentQa(now: number, showLinks: boolean): Promise<StudentQaSession[]> {
  const visible = (await loadQaBoard()).filter((s) => s.visible);
  return Promise.all(
    visible.map(async (s) => {
      const open = showLinks && now < qaEndMs(s);
      const staff = open ? await loadQaStaff(s.org).catch(() => null) : null;
      return { key: `${s.startsAt}|${s.name}`, name: s.name, element: s.element, startsAt: s.startsAt, minutes: s.minutes, meetUrl: staff?.meetUrl ?? null };
    })
  );
}
