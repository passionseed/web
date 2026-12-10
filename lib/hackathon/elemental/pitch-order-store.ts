import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { b2 } from "@/lib/backblaze";

import { OWNER_ELEMENTS, type OwnerElement } from "./owner-link";
import { cleanIds, type PitchOrder } from "./pitch-order";

/**
 * The pitch order in the bucket, no database (like the judging slots in
 * owner-judge-store.ts). One file per element, so two staff ordering different
 * elements never overwrite each other. The files are public by URL, so they
 * hold team ids only: no names, no scores.
 */
export const pitchOrderKey = (element: OwnerElement, edition: string = ELEMENTAL.slug) => `elemental-owners/_pitch-order-${edition}-${element}.json`;

/** Reads give up after this, so a slow bucket never holds up the judge page. */
export const PITCH_ORDER_TIMEOUT_MS = 1500;

async function loadElement(element: OwnerElement): Promise<string[]> {
  const res = await fetch(b2.publicUrl(pitchOrderKey(element)), { cache: "no-store", signal: AbortSignal.timeout(PITCH_ORDER_TIMEOUT_MS) });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`Bucket read failed: ${res.status}`);
  const body = (await res.json().catch(() => null)) as { ids?: unknown } | null;
  return cleanIds(body?.ids);
}

/** Every element's order; throws when the bucket can't be read. */
export async function loadPitchOrder(): Promise<PitchOrder> {
  const lists = await Promise.all(OWNER_ELEMENTS.map(loadElement));
  const order: PitchOrder = {};
  OWNER_ELEMENTS.forEach((element, i) => {
    if (lists[i].length > 0) order[element] = lists[i];
  });
  return order;
}

/** Replaces one element's order. */
export async function savePitchOrder(element: OwnerElement, ids: readonly string[]): Promise<void> {
  await b2.putText(pitchOrderKey(element), JSON.stringify({ v: 1, element, ids: cleanIds(ids), savedAt: new Date().toISOString() }, null, 2));
}
