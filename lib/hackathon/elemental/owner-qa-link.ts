import { createHmac, timingSafeEqual } from "node:crypto";

import { isValidOrg, linkSecret, parseOwnerElement, type OwnerElement } from "./owner-link";
import { cleanQaName } from "./owner-qa";

/**
 * Signed owner links (Big, 2026-12-03): one page per org,
 * /hackathon/elemental/qa?o=<org>&el=<element>&n=<name>&r=<roles>&s=<signature>,
 * where an owner, judge or mentor sees what they've agreed to and picks their
 * own times (the group Q&A, the judging slot), with no login. Owners couldn't
 * find the picker on the owner page, and it needs the login cookie.
 *
 * The link edits only its own org's times. The signature is an HMAC of the
 * org, element, name and roles, with the owner-link secret (owner-link.ts
 * linkSecret) but its own purpose string, so an owner-kit signature never
 * opens this page and this one never opens the upload form. `el`, `n` and `r`
 * are optional: `n` is the name shown, for an org with no saved confirmation;
 * `r` is the roles staff agreed with them, letters in this order:
 *   o = เจ้าของโจทย์ (problem owner)   q = Q&A   j = กรรมการ (judge)   d = Demo Day
 * A link with no `r` is a Q&A link (q).
 *
 * Make one with `pnpm elemental:owner-kit qa-link <org> [element] [--name ...] [--roles qj]`.
 * Rotating the secret breaks the links already sent.
 */

const PURPOSE = "elemental-owner-qa-link:v1";

export const QA_LINK_PATH = "/hackathon/elemental/qa";

export const LINK_ROLES = ["owner", "qa", "judge", "demo"] as const;
export type LinkRole = (typeof LINK_ROLES)[number];
const ROLE_LETTER: Record<LinkRole, string> = { owner: "o", qa: "q", judge: "j", demo: "d" };

export type QaLink = { org: string; element: OwnerElement | null; name: string | null; roles: LinkRole[]; signature: string };

/** "qj": the roles as letters, in LINK_ROLES order. */
export function rolesCode(roles: readonly LinkRole[]): string {
  return LINK_ROLES.filter((r) => roles.includes(r))
    .map((r) => ROLE_LETTER[r])
    .join("");
}

/** The roles in a code like "qj", or null when it isn't letters from "oqjd" in that order, each once. */
export function parseRolesCode(code: string): LinkRole[] | null {
  const roles = LINK_ROLES.filter((r) => code.includes(ROLE_LETTER[r]));
  return rolesCode(roles) === code ? roles : null;
}

function digest(org: string, element: OwnerElement | null, name: string | null, roles: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${PURPOSE}:${org}:${element ?? ""}:${name ?? ""}:${roles}`)
    .digest("base64url")
    .slice(0, 22);
}

export function signQaLink(org: string, element: OwnerElement | null, name: string | null, roles: readonly LinkRole[] = ["qa"], secret = linkSecret()): string {
  if (!secret) throw new Error("Missing ELEMENTAL_OWNER_LINK_SECRET or B2_APPLICATION_KEY");
  if (!isValidOrg(org)) throw new Error(`Invalid org slug: ${org}`);
  if (name !== null && cleanQaName(name) !== name) throw new Error(`Invalid name: ${name}`);
  return digest(org, element, name, rolesCode(roles), secret);
}

function verify(org: string, element: OwnerElement | null, name: string | null, roles: string, signature: string, secret: string): boolean {
  const given = Buffer.from(signature);
  const expected = Buffer.from(digest(org, element, name, roles, secret));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function qaLinkPath(link: QaLink): string {
  const code = rolesCode(link.roles);
  const query = new URLSearchParams({
    o: link.org,
    ...(link.element ? { el: link.element } : {}),
    ...(link.name ? { n: link.name } : {}),
    ...(code === "q" ? {} : { r: code }),
    s: link.signature,
  });
  return `${QA_LINK_PATH}?${query.toString()}`;
}

/**
 * The link from a query or a request body ({ o, el, n, r, s }), or null when
 * it doesn't check out. An `el`, `n` or `r` that is present but malformed
 * fails, rather than quietly dropping out of the signature.
 */
export function readQaLink(params: { o?: unknown; el?: unknown; n?: unknown; r?: unknown; s?: unknown }, secret = linkSecret()): QaLink | null {
  if (!secret || !isValidOrg(params.o) || typeof params.s !== "string") return null;

  const hasElement = params.el !== undefined && params.el !== "";
  const element = hasElement ? parseOwnerElement(params.el) : null;
  if (hasElement && !element) return null;

  const hasName = params.n !== undefined && params.n !== "";
  if (hasName && (typeof params.n !== "string" || cleanQaName(params.n) !== params.n)) return null;
  const name = hasName ? (params.n as string) : null;

  const hasRoles = params.r !== undefined && params.r !== "";
  if (hasRoles && typeof params.r !== "string") return null;
  const code = hasRoles ? (params.r as string) : "q";
  const roles = parseRolesCode(code);
  if (!roles) return null;

  if (!verify(params.o, element, name, code, params.s, secret)) return null;
  return { org: params.o, element, name, roles, signature: params.s };
}
