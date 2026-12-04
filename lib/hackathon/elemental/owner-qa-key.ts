import { createHmac } from "node:crypto";

import { isValidOrg, linkSecret } from "./owner-link";

/**
 * Where a Q&A session's staff fields (host name, Meet link) live. The bucket
 * is public by URL, so they never sit at a guessable key like
 * elemental-owners/<org>/...: the file name is an HMAC of the org with the
 * owner-link secret (linkSecret()). Stable for one secret, so the server finds
 * it again; nobody without the secret can work it out from the org slug.
 * Rotating the secret orphans the files: staff paste the links again.
 */
export const QA_STAFF_PREFIX = "elemental-owners/_qa-staff/";

export function qaStaffKey(org: string, secret: string | null = linkSecret()): string {
  if (!secret) throw new Error("Missing ELEMENTAL_OWNER_LINK_SECRET or B2_APPLICATION_KEY");
  if (!isValidOrg(org)) throw new Error(`Invalid org slug: ${org}`);
  const digest = createHmac("sha256", secret).update(`elemental-owner-qa-staff:v1:${org}`).digest("base64url").slice(0, 32);
  return `${QA_STAFF_PREFIX}${digest}.json`;
}

/**
 * The staff fields every session falls back to (Big, 2026-12-03: one fixed
 * Google Meet room for all owner Q&As; sessions never overlap). Also
 * HMAC-named, so the room's link isn't in this public repo or at a guessable
 * key. Set it with `pnpm elemental:owner-kit qa-meet <url>`.
 */
export function qaStaffDefaultKey(secret: string | null = linkSecret()): string {
  if (!secret) throw new Error("Missing ELEMENTAL_OWNER_LINK_SECRET or B2_APPLICATION_KEY");
  const digest = createHmac("sha256", secret).update("elemental-owner-qa-staff-default:v1").digest("base64url").slice(0, 32);
  return `${QA_STAFF_PREFIX}${digest}.json`;
}
