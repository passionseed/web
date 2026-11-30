import { randomBytes } from "node:crypto";

import { b2 } from "@/lib/backblaze";

import { ownerConfirmKey, ownerConfirmPrefix, parseOwnerConfirmRecord, type OwnerConfirmRecord } from "./owner-confirm";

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
