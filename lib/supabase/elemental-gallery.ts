import "server-only";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { isGalleryElement, type GalleryEntry } from "@/lib/hackathon/elemental/gallery";
import { createAdminClient } from "@/utils/supabase/admin";

const COLUMNS =
  "id, team_id, project_name, project_name_en, element, problem_th, problem_en, description, solution_en, video_url, prototype_url, cover_image_url, screenshot_urls, published_at";

type Row = {
  id: string;
  team_id: string | null;
  project_name: string;
  project_name_en: string | null;
  element: string | null;
  problem_th: string | null;
  problem_en: string | null;
  description: string;
  solution_en: string | null;
  video_url: string;
  prototype_url: string | null;
  cover_image_url: string | null;
  screenshot_urls: string[] | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function teamNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await createAdminClient().from("hackathon_event_teams").select("id, name").in("id", ids);
  if (error) throw new Error(`gallery team names failed: ${error.message}`);
  return new Map((data ?? []).filter((t) => typeof t.name === "string" && t.name.trim()).map((t) => [t.id as string, (t.name as string).trim()]));
}

function toEntry(r: Row, names: Map<string, string>): GalleryEntry {
  return {
    id: r.id,
    teamName: r.team_id ? (names.get(r.team_id) ?? null) : null,
    projectName: r.project_name,
    projectNameEn: r.project_name_en,
    element: isGalleryElement(r.element) ? r.element : null,
    problemTh: r.problem_th,
    problemEn: r.problem_en,
    solutionTh: r.description,
    solutionEn: r.solution_en,
    videoUrl: r.video_url,
    prototypeUrl: r.prototype_url,
    coverImageUrl: r.cover_image_url,
    screenshotUrls: Array.isArray(r.screenshot_urls) ? r.screenshot_urls : [],
  };
}

/** Every hand-in staff approved for the gallery, newest approval first. Nothing else is ever read here. */
export async function listGallery(): Promise<GalleryEntry[]> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_handins")
    .select(COLUMNS)
    .eq("event_slug", ELEMENTAL.slug)
    .eq("is_published", true)
    .order("published_at", { ascending: false })
    .range(0, 499);
  if (error) throw new Error(`gallery list failed: ${error.message}`);
  const rows = (data ?? []) as Row[];
  const names = await teamNames([...new Set(rows.map((r) => r.team_id).filter((id): id is string => Boolean(id)))]);
  return rows.map((r) => toEntry(r, names));
}

/** One approved entry, or null when it isn't approved (or doesn't exist). */
export async function getGalleryEntry(id: string): Promise<GalleryEntry | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_handins")
    .select(COLUMNS)
    .eq("event_slug", ELEMENTAL.slug)
    .eq("is_published", true)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`gallery entry failed: ${error.message}`);
  if (!data) return null;
  const row = data as Row;
  const names = await teamNames(row.team_id ? [row.team_id] : []);
  return toEntry(row, names);
}
