import { createAdminClient } from "@/utils/supabase/admin";

import { SHOWN_USERNAME_COLUMNS, type UsernameFacts } from "./shownUsername";

export type ProfileFacts = UsernameFacts & { avatar_url: string | null };

/**
 * What the server needs to decide which name to show for these people. The
 * email is only for that decision: pass each row through withShownUsername()
 * or shownUsername() before anything reaches a browser. Check who is asking
 * first.
 */
export async function profileFacts(
  ids: ReadonlyArray<string | null | undefined>
): Promise<{ data: ProfileFacts[]; error: { message: string; code?: string } | null }> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (wanted.length === 0) return { data: [], error: null };
  try {
    const { data, error } = await createAdminClient()
      .from("profiles")
      .select(`${SHOWN_USERNAME_COLUMNS}, avatar_url`)
      .in("id", wanted);
    return { data: (data ?? []) as unknown as ProfileFacts[], error };
  } catch (error) {
    // A name is a detail: without it a page shows a neutral one.
    return { data: [], error: { message: error instanceof Error ? error.message : "unknown" } };
  }
}

/** The same for one person; null when there is no such profile. */
export async function profileFactsOf(id: string | null | undefined): Promise<ProfileFacts | null> {
  return (await profileFacts([id])).data[0] ?? null;
}
