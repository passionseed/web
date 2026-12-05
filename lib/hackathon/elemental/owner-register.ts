import { NO_PROBLEM, checkOwnerConfirm, ownerRolesSummary, type OwnerConfirmInput, type OwnerRoles } from "./owner-confirm";
import { isValidOrg, parseOwnerElement, type OwnerElement } from "./owner-link";

/**
 * Self-registration for problem owners and plain mentors on the one owner
 * page, /hackathon/elemental/owner (Big, 2026-11-30). A visitor fills the
 * form, we email them a link, and opening it creates their org folder, saves
 * the same confirmation record the owner kit saves (same terms, same format)
 * and logs them in. Pure functions, shared by the API routes and the tests.
 */

export { NO_PROBLEM };

const ORG_NAME_MAX = 120;

export type OwnerRegistration = {
  orgName: string;
  /** null for a plain mentor (NO_PROBLEM). */
  element: OwnerElement | null;
  /** A plain mentor: no problem, so no clip and no judging. */
  mentorOnly: boolean;
  confirm: OwnerConfirmInput;
};

export type OwnerRegistrationCheck = { ok: true; value: OwnerRegistration } | { ok: false; error: string };

/**
 * Checks the registration form. Errors are Thai, shown as is. Reuses the
 * confirmation checks, so the name, credit, email, roles and agree tick
 * follow exactly the same rules as the owner kit.
 */
export function checkOwnerRegistration(body: Record<string, unknown>): OwnerRegistrationCheck {
  const orgName = typeof body.orgName === "string" ? body.orgName.trim().replace(/\s+/g, " ") : "";
  if (orgName.length > ORG_NAME_MAX) return { ok: false, error: "ข้อความยาวเกินไป" };
  if (!orgName) return { ok: false, error: "ใส่ชื่อองค์กร" };

  const mentorOnly = body.element === NO_PROBLEM;
  const element = mentorOnly ? null : parseOwnerElement(body.element);
  if (!mentorOnly && !element) return { ok: false, error: "เลือกธาตุของโจทย์" };

  const roles = mentorOnly ? { clip: false, judge: false, demoDay: false, mentor: true } : body.roles;
  const credit = typeof body.credit === "string" && body.credit.trim() ? body.credit : orgName;
  const check = checkOwnerConfirm({ ...body, credit, roles });
  if (!check.ok) return check;
  return { ok: true, value: { orgName, element, mentorOnly, confirm: check.value } };
}

/**
 * The readable start of a self-registered org's slug: the Latin letters and
 * digits of the name, or the element (or "mentor") when the name has none,
 * as Thai names usually don't.
 */
export function orgSlugBase(orgName: string, element: OwnerElement | null): string {
  const ascii = orgName
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 32)
    .replace(/-+$/, "");
  return ascii.length >= 2 ? ascii : (element ?? "mentor");
}

const SUFFIX = /^[a-z0-9]{5}$/;

/**
 * A self-registered org's slug always ends in a random part ("living-river-k3f9q").
 * Links the team signs by hand never have one, so a registrant can't land in an
 * existing org's folder (or one the team has sent a link for but that has no
 * files yet) by typing that org's name.
 */
export function selfOrgSlug(orgName: string, element: OwnerElement | null, suffix: string): string {
  if (!SUFFIX.test(suffix)) throw new Error("Bad slug suffix");
  const slug = `${orgSlugBase(orgName, element)}-${suffix}`;
  if (!isValidOrg(slug)) throw new Error(`Bad org slug: ${slug}`);
  return slug;
}

/**
 * Picks a slug whose folder is empty. Tries a few random suffixes; a clash is
 * already near impossible (36^5 suffixes per name), this is belt and braces.
 */
export async function pickFreeOrgSlug(
  orgName: string,
  element: OwnerElement | null,
  randomSuffix: () => string,
  folderExists: (org: string) => Promise<boolean>,
  tries = 5
): Promise<string> {
  for (let i = 0; i < tries; i++) {
    const slug = selfOrgSlug(orgName, element, randomSuffix());
    if (!(await folderExists(slug))) return slug;
  }
  throw new Error("No free org slug");
}

/** What a self-registered org stores about itself: elemental-owners/<org>/_org.json. */
export type OwnerOrgMeta = {
  v: 1;
  name: string;
  element: OwnerElement | null;
  mentorOnly: boolean;
  source: "self";
  createdAt: string;
};

export function parseOwnerOrgMeta(raw: unknown): OwnerOrgMeta | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || typeof r.name !== "string" || r.source !== "self" || typeof r.createdAt !== "string") return null;
  return { v: 1, name: r.name, element: parseOwnerElement(r.element), mentorOnly: r.mentorOnly === true, source: "self", createdAt: r.createdAt };
}

/**
 * Staff approval of a self-registered org (security pass, 2026-12-01):
 * elemental-owners/<org>/_approved.json, written only from
 * /admin/hackathon/owners. Anyone can register with any org name, and the
 * bucket is public, so a self-registered org can't upload files until staff
 * have looked at it. Orgs the team invited by signed link have no _org.json
 * and upload as before. The file says only when: the bucket is public, so no
 * staff names or ids go in it.
 */
export type OwnerOrgApproval = { v: 1; approvedAt: string };

/** Whether an org may upload: an invited org (no _org.json) always; a self-registered one once staff approve it. */
export function ownerUploadsOpen(org: { selfRegistered: boolean; approved: boolean }): boolean {
  return !org.selfRegistered || org.approved;
}

/** What the upload routes answer a self-registered org staff haven't approved yet. Thai, shown as is. */
export const UPLOADS_WAIT_FOR_APPROVAL = "ทีมงานกำลังตรวจองค์กรของคุณ ส่งไฟล์ได้หลังทีมงานยืนยัน";

/**
 * A registration waiting for its email link: elemental-owners/_pending/<id>.json.
 * The id is 128 random bits, so the public bucket can't be browsed for it.
 * `org` is set once the link has been opened, so opening it again logs in to
 * the same org instead of making a second one.
 */
export type PendingRegistration = OwnerRegistration & {
  v: 1;
  id: string;
  /** The terms shown when they ticked agree, kept word for word. */
  terms: string[];
  createdAt: string;
  org?: string;
};

export const PENDING_ID = /^[a-f0-9]{32}$/;

export const pendingKey = (id: string) => {
  if (!PENDING_ID.test(id)) throw new Error("Bad pending id");
  return `elemental-owners/_pending/${id}.json`;
};

export function parsePendingRegistration(raw: unknown): PendingRegistration | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || typeof r.id !== "string" || !PENDING_ID.test(r.id) || typeof r.createdAt !== "string") return null;
  const confirm = (typeof r.confirm === "object" && r.confirm !== null ? r.confirm : {}) as Record<string, unknown>;
  const check = checkOwnerRegistration({
    ...confirm,
    orgName: r.orgName,
    element: r.mentorOnly === true ? NO_PROBLEM : r.element,
    agree: true,
  });
  if (!check.ok) return null;
  return {
    ...check.value,
    v: 1,
    id: r.id,
    terms: Array.isArray(r.terms) ? r.terms.filter((t): t is string => typeof t === "string") : [],
    createdAt: r.createdAt,
    ...(isValidOrg(r.org) ? { org: r.org } : {}),
  };
}

function rolesLine(roles: OwnerRoles): string {
  return [
    `clip ${roles.clip ? "✓" : "✗"}`,
    `judge ${roles.judge ? (roles.demoDay ? "✓ + Demo Day" : "✓ online") : "✗"}`,
    `mentor ${roles.mentor ? "✓" : "✗"}`,
  ].join(" · ");
}

/**
 * The team's Discord ping when someone registers on the owner page. Every
 * self-registered org waits for approval (uploads, and mentor hours when they
 * mentor), so the ping always links the approval page. Never includes the
 * email: the channel is for the team, but emails stay out of chat.
 */
export function ownerRegisteredMessage(input: {
  org: string;
  orgName: string;
  element: OwnerElement | null;
  confirm: OwnerConfirmInput;
  adminUrl: string;
}): string {
  const { org, orgName, element, confirm, adminUrl } = input;
  const where = element ?? "mentor only";
  const head = [`🆕 **${orgName}** (${where}) registered`, rolesLine(confirm.roles), `needs approval: ${adminUrl}`];
  return [
    head.join(" · "),
    `${confirm.name}${confirm.title ? `, ${confirm.title}` : ""} · credit: ${confirm.credit} · folder: ${org}`,
  ].join("\n");
}

/** One line for the "what you chose" checklist row. */
export function ownerChoicesLine(roles: OwnerRoles): string {
  return ownerRolesSummary(roles).join(" · ") || "ยังไม่ได้เลือก";
}
