import { randomBytes } from "node:crypto";

import { b2 } from "@/lib/backblaze";

import { ownerPrefillKey, ownerPrefillPrefix, parseOwnerPrefill, type OwnerPrefill } from "./owner-prefill";

/** The org's prefill (owner-prefill.ts), or null when staff haven't set one. Throws when the bucket can't be read. */
export async function loadOwnerPrefill(org: string): Promise<OwnerPrefill | null> {
  const newest = (await b2.listObjects(ownerPrefillPrefix(org)))
    .filter((o) => o.key.endsWith(".json"))
    .sort((a, b) => a.key.localeCompare(b.key))
    .pop();
  if (!newest) return null;
  const res = await fetch(b2.publicUrl(newest.key), { cache: "no-store" });
  if (!res.ok) throw new Error(`Prefill read failed: ${res.status}`);
  return parseOwnerPrefill(await res.json().catch(() => null));
}

/** Saves the org's prefill and removes the older ones, so there's only ever one. */
export async function saveOwnerPrefill(org: string, prefill: OwnerPrefill): Promise<void> {
  const older = await b2.listObjects(ownerPrefillPrefix(org));
  await b2.putText(ownerPrefillKey(org, randomBytes(9).toString("hex")), JSON.stringify(prefill, null, 2));
  for (const o of older) await b2.deleteFile(o.key);
}

/** Removes the org's prefill. Returns how many files went (0 when there was none). */
export async function clearOwnerPrefill(org: string): Promise<number> {
  const files = await b2.listObjects(ownerPrefillPrefix(org));
  for (const o of files) await b2.deleteFile(o.key);
  return files.length;
}
