import { randomBytes } from "node:crypto";

import { b2 } from "@/lib/backblaze";

import {
  normalizeOwnerEmail,
  ownerConfirmKey,
  ownerConfirmPrefix,
  parseOwnerConfirmRecord,
  type OwnerConfirmRecord,
} from "./owner-confirm";
import { isValidOrg, parseOwnerElement, type OwnerElement } from "./owner-link";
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
 * Lets this email log in as this org. Only for an email the owner proved is
 * theirs by opening a link we sent to it (registration, email change). An
 * email already tied to another org is left alone: one org's link must not
 * move another org's owner (returns false).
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

/** Whether this email already logs in to this org, so the confirmation can save it without a link. */
export async function isOwnerLoginFor(email: string, org: string): Promise<boolean> {
  return (await findOwnerByEmail(email))?.org === org;
}

/**
 * A new login email typed on the confirmation form, waiting for its link:
 * elemental-owners/_email-change/<id>.json. The id is 128 random bits, so the
 * public bucket can't be browsed for it.
 */
export type OwnerEmailChange = { v: 1; id: string; org: string; element: OwnerElement | null; email: string; createdAt: string };

const CHANGE_ID = /^[a-f0-9]{32}$/;

function ownerEmailChangeKey(id: string): string {
  if (!CHANGE_ID.test(id)) throw new Error("Bad email change id");
  return `elemental-owners/_email-change/${id}.json`;
}

function parseOwnerEmailChange(raw: unknown): OwnerEmailChange | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const email = normalizeOwnerEmail(r.email);
  if (r.v !== 1 || typeof r.id !== "string" || !CHANGE_ID.test(r.id) || !isValidOrg(r.org) || !email) return null;
  if (typeof r.createdAt !== "string") return null;
  return { v: 1, id: r.id, org: r.org, element: parseOwnerElement(r.element), email, createdAt: r.createdAt };
}

/**
 * Stores a new email until the link we send to it is opened. Returns the id
 * for the link, or null when the email already logs in to another org: then
 * no link goes out, and the route answers the owner the same either way.
 */
export async function startOwnerEmailChange(email: string, who: OwnerIdentity, now = new Date()): Promise<string | null> {
  const current = await findOwnerByEmail(email);
  if (current && current.org !== who.org) {
    console.warn("[elemental owner] new email already belongs to another org; no link sent", { org: who.org });
    return null;
  }
  const id = randomBytes(16).toString("hex");
  const change: OwnerEmailChange = { v: 1, id, org: who.org, element: who.element, email, createdAt: now.toISOString() };
  await b2.putText(ownerEmailChangeKey(id), JSON.stringify(change, null, 2));
  return id;
}

export async function loadOwnerEmailChange(id: string): Promise<OwnerEmailChange | null> {
  const res = await fetch(b2.publicUrl(ownerEmailChangeKey(id)), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Email change read failed: ${res.status}`);
  return parseOwnerEmailChange(await res.json().catch(() => null));
}

/**
 * Runs when the link is opened, which proves the new email is theirs. The
 * link works once. It still has to be the org's newest typed email (a later
 * save replaces it), and not another org's login by now. Then the new email
 * logs in to the org, the confirmation shows it, and the old email stops
 * logging in. Returns who to log in, or null when the change can't go ahead.
 */
export async function completeOwnerEmailChange(change: OwnerEmailChange): Promise<OwnerIdentity | null> {
  await b2.deleteFile(ownerEmailChangeKey(change.id));

  const latest = await loadOwnerConfirm(change.org);
  if (!latest || latest.pendingEmail !== change.email) return null;

  const who: OwnerIdentity = { org: change.org, element: change.element };
  if (!(await saveOwnerEmail(change.email, who))) return null;

  const updated: OwnerConfirmRecord = { ...latest, email: change.email };
  delete updated.pendingEmail;
  await saveOwnerConfirm(updated);

  const old = latest.email;
  if (old && old !== change.email && (await isOwnerLoginFor(old, change.org))) {
    await b2.deleteFile(ownerEmailIndexKey(old));
  }
  return who;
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
