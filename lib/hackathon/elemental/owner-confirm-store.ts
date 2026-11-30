import { randomBytes } from "node:crypto";

import { b2 } from "@/lib/backblaze";

import { ownerConfirmKey, ownerConfirmPrefix, parseOwnerConfirmRecord, type OwnerConfirmRecord } from "./owner-confirm";
import { isValidOrg, parseOwnerElement } from "./owner-link";
import { ownerEmailIndexKey, type OwnerIdentity } from "./owner-session";
import { isOwnerUploadKey } from "./owner-upload";

/** The org's newest saved confirmation, or null if none (or B2 can't be read). */
export async function loadOwnerConfirm(org: string): Promise<OwnerConfirmRecord | null> {
  try {
    const objects = await b2.listObjects(ownerConfirmPrefix(org));
    const newest = objects.filter((o) => o.key.endsWith(".json")).sort((a, b) => a.key.localeCompare(b.key)).pop();
    if (!newest) return null;
    const res = await fetch(b2.publicUrl(newest.key), { cache: "no-store" });
    if (!res.ok) return null;
    return parseOwnerConfirmRecord(await res.json());
  } catch (error) {
    console.error("Couldn't load the owner confirmation", error);
    return null;
  }
}

/** Saves a new record. Older ones stay, so there's a history of changes. */
export async function saveOwnerConfirm(record: OwnerConfirmRecord): Promise<void> {
  await b2.putText(ownerConfirmKey(record.org, randomBytes(9).toString("hex")), JSON.stringify(record, null, 2));
}

/**
 * Lets this email log in as this org. An email saved by an earlier
 * confirmation keeps working. An email already tied to another org is left
 * alone: one org's link must not move another org's owner (returns false).
 */
export async function saveOwnerEmail(email: string, who: OwnerIdentity): Promise<boolean> {
  const current = await findOwnerByEmail(email);
  if (current && current.org !== who.org) {
    console.warn("[elemental owner] email already belongs to another org; not moved", { org: who.org, existing: current.org });
    return false;
  }
  await b2.putText(ownerEmailIndexKey(email), JSON.stringify({ org: who.org, element: who.element }));
  return true;
}

/** The org an email logs in as, or null if no confirmation gave this email. */
export async function findOwnerByEmail(email: string): Promise<OwnerIdentity | null> {
  const res = await fetch(b2.publicUrl(ownerEmailIndexKey(email)), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Owner email lookup failed: ${res.status}`);
  const data = (await res.json().catch(() => null)) as { org?: unknown; element?: unknown } | null;
  if (!data || !isValidOrg(data.org)) return null;
  return { org: data.org, element: parseOwnerElement(data.element) };
}

export type OwnerUploadedFile = { key: string; url: string; size: number; uploadedAt: string | null };

/** The files this org has uploaded, oldest first. Empty if B2 can't be read. */
export async function loadOwnerUploads(org: string): Promise<OwnerUploadedFile[]> {
  try {
    const objects = await b2.listObjects(`elemental-owners/${org}/`);
    return objects
      .filter((o) => isOwnerUploadKey(org, o.key))
      .map((o) => ({ key: o.key, url: b2.publicUrl(o.key), size: o.size, uploadedAt: o.lastModified?.toISOString() ?? null }));
  } catch (error) {
    console.error("Couldn't list the owner uploads", error);
    return [];
  }
}
