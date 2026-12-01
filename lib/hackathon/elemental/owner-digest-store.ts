import { b2 } from "@/lib/backblaze";

import { isValidOrg } from "./owner-link";

/**
 * Which digests went to which owner: one small file per sent digest, next to
 * the owner's other files (no database change).
 *   elemental-owners/<org>/_digest/<YYYY-MM-DD>.json  { day, sentAt, teams, active }
 * The bucket is public-read, so a record holds counts only: no email, no
 * team name, no student text. Drafts write nothing here.
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function digestRecordKey(org: string, day: string): string {
  if (!isValidOrg(org)) throw new Error(`Invalid org slug: ${org}`);
  if (!DAY.test(day)) throw new Error(`Invalid digest day: ${day}`);
  return `elemental-owners/${org}/_digest/${day}.json`;
}

/** "_digest/2026-12-06.json" (the path under the org's folder) → "2026-12-06", else null. */
export function parseDigestRecordPath(rel: string): string | null {
  const m = /^_digest\/(\d{4}-\d{2}-\d{2})\.json$/.exec(rel);
  return m ? m[1] : null;
}

export type DigestRecord = { day: string; sentAt: string; teams: number; active: number };

/** Notes that this owner's digest for this day went out. */
export async function saveDigestRecord(org: string, record: DigestRecord): Promise<void> {
  await b2.putText(digestRecordKey(org, record.day), JSON.stringify(record));
}
