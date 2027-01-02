import { neutralName } from "./shownUsername";

/** The most ids one request may ask for. */
export const MAX_SHOWN_PROFILE_IDS = 100;

export interface ShownProfile {
  id: string;
  /** The username, or null when this person has not picked one yet. */
  username: string | null;
  /** The username or a neutral name. Never empty. */
  shown_username: string;
  full_name: string | null;
  avatar_url: string | null;
}

async function fetchChunk(ids: string[]): Promise<ShownProfile[]> {
  try {
    const response = await fetch("/api/profiles/shown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const body = await response.json();
    return Array.isArray(body?.profiles) ? body.profiles : [];
  } catch (error) {
    // Names are a detail of these screens: show neutral ones, don't fail the page.
    console.warn("[profiles] could not load shown names:", error);
    return [];
  }
}

/**
 * Browser only. Looks up the names other people may see, through the server, so
 * a hidden username never reaches the browser. Returns a lookup that always
 * answers: an id that could not be loaded gets a neutral name.
 */
export async function fetchShownProfiles(
  ids: Array<string | null | undefined>,
): Promise<(id: string | null | undefined) => ShownProfile> {
  const unique = Array.from(new Set(ids.filter((id): id is string => !!id)));
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += MAX_SHOWN_PROFILE_IDS) {
    chunks.push(unique.slice(i, i + MAX_SHOWN_PROFILE_IDS));
  }
  const found = new Map(
    (await Promise.all(chunks.map(fetchChunk))).flat().map((p) => [p.id, p]),
  );
  return (id) =>
    (id ? found.get(id) : undefined) ?? {
      id: id ?? "",
      username: null,
      shown_username: neutralName(id),
      full_name: null,
      avatar_url: null,
    };
}
