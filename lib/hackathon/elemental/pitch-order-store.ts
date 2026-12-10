import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { b2 } from "@/lib/backblaze";

import type { OwnerElement } from "./owner-link";
import { cleanIds, parsePitchOrder, type PitchOrder } from "./pitch-order";

/**
 * The pitch order in the bucket, no database (like the judging slots in
 * owner-judge-store.ts). The file is public by URL, so it holds team ids only:
 * no names, no scores.
 */
export const pitchOrderKey = (edition: string = ELEMENTAL.slug) => `elemental-owners/_pitch-order-${edition}.json`;

export async function loadPitchOrder(): Promise<PitchOrder> {
  const res = await fetch(b2.publicUrl(pitchOrderKey()), { cache: "no-store" });
  if (res.status === 404) return {};
  if (!res.ok) throw new Error(`Bucket read failed: ${res.status}`);
  return parsePitchOrder(await res.json().catch(() => null));
}

/** Replaces one element's order; the other elements keep theirs. */
export async function savePitchOrder(element: OwnerElement, ids: readonly string[]): Promise<PitchOrder> {
  const current = await loadPitchOrder();
  const byElement: PitchOrder = { ...current, [element]: cleanIds(ids) };
  await b2.putText(pitchOrderKey(), JSON.stringify({ v: 1, byElement, savedAt: new Date().toISOString() }, null, 2));
  return byElement;
}
