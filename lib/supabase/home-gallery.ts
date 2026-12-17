import "server-only";

import { unstable_cache } from "next/cache";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { pickHomeGallery, type HomeGallery } from "@/lib/content/home-winners";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Ids of every published gallery entry, cached for five minutes so a team
 * taken down leaves the home page quickly. A failure throws, because
 * unstable_cache would keep a returned null for the whole five minutes.
 */
const publishedIds = unstable_cache(
  async (): Promise<string[]> => {
    const { data, error } = await createAdminClient()
      .from("hackathon_event_handins")
      .select("id")
      .eq("event_slug", ELEMENTAL.slug)
      .eq("is_published", true)
      .range(0, 999);
    if (error) throw new Error(`home gallery failed: ${error.message}`);
    return (data ?? []).map((row) => row.id as string);
  },
  ["home-gallery-ids"],
  { revalidate: 300 },
);

export async function getHomeGallery(): Promise<HomeGallery> {
  return pickHomeGallery(await publishedIds().catch(() => null));
}
