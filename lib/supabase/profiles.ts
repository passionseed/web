import { fetchShownProfiles } from "@/lib/profile/fetchShownProfiles";

export type MinimalProfile = {
  id: string;
  /** null when the person has not picked a username yet. */
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
};

/**
 * Fetch profiles by an array of user IDs and return a map keyed by ID.
 * Goes through the server, which hides generated usernames.
 */
export const getProfilesByIds = async (
  ids: string[]
): Promise<Record<string, MinimalProfile>> => {
  const shownProfile = await fetchShownProfiles(ids || []);

  const out: Record<string, MinimalProfile> = {};
  for (const id of ids || []) {
    if (!id) continue;
    const { username, full_name, avatar_url } = shownProfile(id);
    out[id] = { id, username, full_name, avatar_url };
  }
  return out;
};
