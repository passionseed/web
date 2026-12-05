import { randomBytes } from "node:crypto";

import { b2 } from "@/lib/backblaze";

import { CONFIRM_TERMS, type OwnerConfirmRecord } from "./owner-confirm";
import { findOwnerByEmail, saveOwnerConfirm, saveOwnerEmail } from "./owner-confirm-store";
import type { OwnerIdentity } from "./owner-session";
import { isValidOrg } from "./owner-link";
import {
  ownerUploadsOpen,
  parseOwnerOrgMeta,
  parsePendingRegistration,
  pendingKey,
  pickFreeOrgSlug,
  type OwnerOrgApproval,
  type OwnerOrgMeta,
  type OwnerRegistration,
  type PendingRegistration,
} from "./owner-register";

const orgMetaKey = (org: string) => `elemental-owners/${org}/_org.json`;
const orgApprovalKey = (org: string) => `elemental-owners/${org}/_approved.json`;

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const randomSuffix = () => Array.from(randomBytes(5), (b) => ALPHABET[b % ALPHABET.length]).join("");

/** Stores a registration until its email link is opened. Returns its id. */
export async function savePendingRegistration(registration: OwnerRegistration, now = new Date()): Promise<string> {
  const id = randomBytes(16).toString("hex");
  const pending: PendingRegistration = { ...registration, v: 1, id, terms: [...CONFIRM_TERMS], createdAt: now.toISOString() };
  await b2.putText(pendingKey(id), JSON.stringify(pending, null, 2));
  return id;
}

export async function loadPendingRegistration(id: string): Promise<PendingRegistration | null> {
  const res = await fetch(b2.publicUrl(pendingKey(id)), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Pending registration read failed: ${res.status}`);
  return parsePendingRegistration(await res.json().catch(() => null));
}

/** Whether anything at all is stored under this org's folder. */
export async function orgFolderExists(org: string): Promise<boolean> {
  return (await b2.listObjects(`elemental-owners/${org}/`)).length > 0;
}

/** A self-registered org's own details, or null for an org the team invited by link. */
export async function loadOwnerOrgMeta(org: string): Promise<OwnerOrgMeta | null> {
  const res = await fetch(b2.publicUrl(orgMetaKey(org)), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Org details read failed: ${res.status}`);
  return parseOwnerOrgMeta(await res.json().catch(() => null));
}

export type CompletedRegistration =
  | { created: false; who: OwnerIdentity }
  | { created: true; who: OwnerIdentity; record: OwnerConfirmRecord; meta: OwnerOrgMeta };

/**
 * Runs when the registration link is opened, which proves the email is
 * theirs. Opened before: logs in to the same org. Email already an owner's:
 * logs in to that org and makes nothing new. Otherwise: a new org folder
 * with a random slug, the confirmation record (same format and terms as the
 * owner kit), and the email login.
 */
export async function completeRegistration(pending: PendingRegistration): Promise<CompletedRegistration> {
  if (pending.org) return { created: false, who: { org: pending.org, element: pending.element } };

  const existing = await findOwnerByEmail(pending.confirm.email);
  if (existing) {
    await b2.putText(pendingKey(pending.id), JSON.stringify({ ...pending, org: existing.org }, null, 2));
    return { created: false, who: existing };
  }

  const org = await pickFreeOrgSlug(pending.orgName, pending.element, randomSuffix, orgFolderExists);
  const meta: OwnerOrgMeta = {
    v: 1,
    name: pending.orgName,
    element: pending.element,
    mentorOnly: pending.mentorOnly,
    source: "self",
    createdAt: new Date().toISOString(),
  };
  await b2.putText(orgMetaKey(org), JSON.stringify(meta, null, 2));
  const record: OwnerConfirmRecord = {
    v: 1,
    org,
    element: pending.element,
    ...pending.confirm,
    terms: pending.terms,
    savedAt: pending.createdAt,
  };
  await saveOwnerConfirm(record);
  await saveOwnerEmail(record.email, { org, element: pending.element });
  await b2.putText(pendingKey(pending.id), JSON.stringify({ ...pending, org }, null, 2));
  return { created: true, who: { org, element: pending.element }, record, meta };
}

/**
 * Whether this org may upload files now (see ownerUploadsOpen). Read straight
 * from the bucket, not the public URL, so an approval counts at once. Errors
 * propagate: the upload routes refuse rather than guess.
 */
export async function ownerUploadsAllowed(org: string): Promise<boolean> {
  const [meta, approval] = await Promise.all([b2.headObject(orgMetaKey(org)), b2.headObject(orgApprovalKey(org))]);
  return ownerUploadsOpen({ selfRegistered: meta !== null, approved: approval !== null });
}

export type ApproveOrgResult = "approved" | "already_approved" | "not_self_registered";

/**
 * Staff approve a self-registered org from /admin/hackathon/owners, which
 * opens its uploads. An invited org needs nothing; approving twice is safe.
 */
export async function approveOwnerOrg(org: string, now = new Date()): Promise<ApproveOrgResult> {
  if (!isValidOrg(org)) return "not_self_registered";
  const [meta, approval] = await Promise.all([b2.headObject(orgMetaKey(org)), b2.headObject(orgApprovalKey(org))]);
  if (!meta) return "not_self_registered";
  if (approval) return "already_approved";
  const record: OwnerOrgApproval = { v: 1, approvedAt: now.toISOString() };
  await b2.putText(orgApprovalKey(org), JSON.stringify(record, null, 2));
  return "approved";
}
