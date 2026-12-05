import { OWNER_FIELD_LIMIT, ownerFieldText, type OwnerRoles } from "./owner-confirm";
import { isValidOrg } from "./owner-link";

/**
 * What we already know about a problem owner, set by staff so the owner kit's
 * confirm form starts filled in: name, title, credit, and the roles they agreed
 * to on a call or by email. The owner still checks it, adds their email, ticks
 * the terms and saves; until then it counts for nothing. Stored per org, not in
 * the link, so links already sent pick it up. A saved confirmation always wins.
 *
 * Never holds an email: the email logs the owner in, so only they type it.
 *
 * Stored at elemental-owners/<org>/_prefill/<time>_<random>.json, newest wins,
 * like _confirm/. Not at a fixed name such as _prefill.json: the bucket is
 * public by URL and org slugs are in the links we send, so a fixed name would
 * publish a person's name and title before they agreed to anything. Listing
 * needs the bucket key, so the random part keeps it unguessable.
 *
 * Pure functions, shared by the store, the script and the tests.
 */

export type OwnerPrefill = {
  name?: string;
  title?: string;
  credit?: string;
  /** Left out when staff don't know: the form keeps its default (clip ticked). */
  roles?: OwnerRoles;
  /** When staff set it. */
  at: string;
};

/** The folder inside an org's folder. Ours, not the owner's: never an upload, never their activity. */
export const PREFILL_DIR = "_prefill/";

export function ownerPrefillPrefix(org: string): string {
  if (!isValidOrg(org)) throw new Error(`Invalid org slug: ${org}`);
  return `elemental-owners/${org}/${PREFILL_DIR}`;
}

export function ownerPrefillKey(org: string, random: string, now = new Date()): string {
  return `${ownerPrefillPrefix(org)}${now.getTime()}_${random}.json`;
}

const TEXT_FIELDS = ["name", "title", "credit"] as const;
const ROLE_NAMES = ["clip", "judge", "demoDay", "mentor"] as const;

export type OwnerPrefillCheck = { ok: true; value: OwnerPrefill } | { ok: false; error: string };

/** The stored roles object, the same rules as the confirm form: demoDay only with judge, at least one role. */
function checkRoles(raw: unknown): OwnerRoles | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const roles: OwnerRoles = { clip: r.clip === true, judge: r.judge === true, demoDay: r.judge === true && r.demoDay === true, mentor: r.mentor === true };
  return roles.clip || roles.judge || roles.mentor ? roles : null;
}

/**
 * Checks what staff typed (the script) or a stored record. Text follows the
 * confirm form's limits; empty fields are left out. Only these fields are
 * kept, so an email (or anything else) never gets through. Errors are English:
 * only staff see them.
 */
export function checkOwnerPrefill(input: Record<string, unknown>, at: string): OwnerPrefillCheck {
  const value: Omit<OwnerPrefill, "at"> = {};
  for (const field of TEXT_FIELDS) {
    const text = ownerFieldText(input[field], OWNER_FIELD_LIMIT[field]);
    if (text === null) return { ok: false, error: `${field} must be text of at most ${OWNER_FIELD_LIMIT[field]} characters.` };
    if (text) value[field] = text;
  }
  if (input.roles !== undefined) {
    const roles = checkRoles(input.roles);
    if (!roles) return { ok: false, error: "roles must include at least one of clip, judge or mentor." };
    value.roles = roles;
  }
  if (!value.name && !value.title && !value.credit && !value.roles) {
    return { ok: false, error: "Nothing to prefill: give a name, title, credit or roles." };
  }
  return { ok: true, value: { ...value, at } };
}

/** Reads a stored record back, or null if it isn't one. */
export function parseOwnerPrefill(raw: unknown): OwnerPrefill | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.at !== "string") return null;
  const check = checkOwnerPrefill(r, r.at);
  return check.ok ? check.value : null;
}

/**
 * The script's --roles list ("clip,judge,demoDay"): the roles named are on,
 * the rest off. Case doesn't matter.
 */
export function prefillRolesFromList(list: string): { ok: true; roles: OwnerRoles } | { ok: false; error: string } {
  const names = new Set<string>();
  for (const part of list.split(",").map((s) => s.trim()).filter(Boolean)) {
    const name = ROLE_NAMES.find((r) => r.toLowerCase() === part.toLowerCase());
    if (!name) return { ok: false, error: `Unknown role "${part}". Use clip, judge, demoDay or mentor.` };
    names.add(name);
  }
  const roles: OwnerRoles = { clip: names.has("clip"), judge: names.has("judge"), demoDay: names.has("demoDay"), mentor: names.has("mentor") };
  if (roles.demoDay && !roles.judge) return { ok: false, error: "demoDay only counts with judge: add judge too." };
  if (!roles.clip && !roles.judge && !roles.mentor) return { ok: false, error: "Give at least one of clip, judge or mentor." };
  return { ok: true, roles };
}
