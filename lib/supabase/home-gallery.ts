import "server-only";

import { unstable_cache } from "next/cache";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { HOME_WINNERS, pickHomeGallery, type HomeGallery } from "@/lib/content/home-winners";
import { createAdminClient } from "@/utils/supabase/admin";

/** Staff hiding or showing a hand-in clears this, so a takedown reaches the home page at once. */
export const HOME_GALLERY_TAG = "home-gallery";

/** Ids of every published gallery entry. A failure throws, so it is never cached as an answer. */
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
  { revalidate: 300, tags: [HOME_GALLERY_TAG] },
);

/**
 * What the home page may show. If the database can't say who is still public,
 * it shows no team: one of them may have been taken down. Previews and staging
 * have no database key at all, so they show the fixed list.
 */
export async function getHomeGallery(): Promise<HomeGallery> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { winners: HOME_WINNERS, total: null };
  try {
    return pickHomeGallery(await publishedIds());
  } catch (error) {
    console.error("[home] gallery unavailable:", error);
    return { winners: [], total: null };
  }
}
