import { createHmac, timingSafeEqual } from "node:crypto";

import { isValidOrg, linkSecret, parseOwnerElement, type OwnerElement } from "./owner-link";
import { cleanQaName } from "./owner-qa";

/**
 * Signed Q&A links (Big, 2026-12-03): one page per org,
 * /hackathon/elemental/qa?o=<org>&el=<element>&n=<name>&s=<signature>, where
 * an owner picks or moves their group Q&A with no login. Owners couldn't find
 * the picker on the owner page, and it needs the login cookie.
 *
 * The link edits only its own org's session (elemental-owners/<org>/_qa.json).
 * The signature is an HMAC of the org, the element and the name, with the
 * owner-link secret (owner-link.ts linkSecret) but its own purpose string, so
 * an owner-kit signature never opens this page and a Q&A signature never
 * opens the upload form. `el` and `n` are optional: an org with a saved
 * confirmation already has both. `n` is the name students see, for an org
 * with no confirmation (a sponsor, say).
 *
 * Make one with `pnpm elemental:owner-kit qa-link <org> [element] [--name "Sponsor Co"]`.
 * Rotating the secret breaks the links already sent.
 */

const PURPOSE = "elemental-owner-qa-link:v1";

export const QA_LINK_PATH = "/hackathon/elemental/qa";

export type QaLink = { org: string; element: OwnerElement | null; name: string | null; signature: string };

function digest(org: string, element: OwnerElement | null, name: string | null, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${PURPOSE}:${org}:${element ?? ""}:${name ?? ""}`)
    .digest("base64url")
    .slice(0, 22);
}

export function signQaLink(org: string, element: OwnerElement | null, name: string | null, secret = linkSecret()): string {
  if (!secret) throw new Error("Missing ELEMENTAL_OWNER_LINK_SECRET or B2_APPLICATION_KEY");
  if (!isValidOrg(org)) throw new Error(`Invalid org slug: ${org}`);
  if (name !== null && cleanQaName(name) !== name) throw new Error(`Invalid name: ${name}`);
  return digest(org, element, name, secret);
}

export function verifyQaLink(org: unknown, element: OwnerElement | null, name: string | null, signature: unknown, secret = linkSecret()): org is string {
  if (!secret || !isValidOrg(org) || typeof signature !== "string") return false;
  const given = Buffer.from(signature);
  const expected = Buffer.from(digest(org, element, name, secret));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function qaLinkPath(link: Omit<QaLink, "signature"> & { signature: string }): string {
  const query = new URLSearchParams({
    o: link.org,
    ...(link.element ? { el: link.element } : {}),
    ...(link.name ? { n: link.name } : {}),
    s: link.signature,
  });
  return `${QA_LINK_PATH}?${query.toString()}`;
}

/**
 * The link from a query or a request body ({ o, el, n, s }), or null when it
 * doesn't check out. An `el` or `n` that is present but malformed fails, rather
 * than quietly dropping out of the signature.
 */
export function readQaLink(params: { o?: unknown; el?: unknown; n?: unknown; s?: unknown }, secret = linkSecret()): QaLink | null {
  const hasElement = params.el !== undefined && params.el !== "";
  const element = hasElement ? parseOwnerElement(params.el) : null;
  if (hasElement && !element) return null;

  const hasName = params.n !== undefined && params.n !== "";
  if (hasName && (typeof params.n !== "string" || cleanQaName(params.n) !== params.n)) return null;
  const name = hasName ? (params.n as string) : null;

  if (!verifyQaLink(params.o, element, name, params.s, secret)) return null;
  return { org: params.o as string, element, name, signature: params.s as string };
}
