import type { ElementKey } from "@/components/hackathon/elemental/media";

/**
 * The public Elemental gallery (/hackathon/elemental/gallery, Angpao
 * 2026-12-10): hand-ins staff approved, with the team and project names
 * (never students' names), the element, the work and its links.
 */
export type GalleryEntry = {
  id: string;
  teamName: string | null;
  projectName: string;
  projectNameEn: string | null;
  element: ElementKey | null;
  problemTh: string | null;
  problemEn: string | null;
  solutionTh: string;
  solutionEn: string | null;
  videoUrl: string;
  prototypeUrl: string | null;
  coverImageUrl: string | null;
  screenshotUrls: string[];
};

export const GALLERY_ELEMENTS: readonly ElementKey[] = ["water", "earth", "air", "fire", "aether"];

export function isGalleryElement(v: unknown): v is ElementKey {
  return typeof v === "string" && (GALLERY_ELEMENTS as readonly string[]).includes(v);
}

/** Entries of one element, or all of them, in the order given. */
export function filterByElement(entries: readonly GalleryEntry[], element: ElementKey | "all"): GalleryEntry[] {
  return element === "all" ? [...entries] : entries.filter((e) => e.element === element);
}

/**
 * What a visitor sees first: the prize winners in prize order, then projects
 * with a picture, then the ones without. Inside each group the order given stays.
 */
export function galleryOrder<E extends Pick<GalleryEntry, "id" | "coverImageUrl">>(entries: readonly E[], winnerIds: readonly string[]): E[] {
  const rank = (e: E) => {
    const prize = winnerIds.indexOf(e.id);
    if (prize >= 0) return prize;
    return winnerIds.length + (e.coverImageUrl ? 0 : 1);
  };
  return [...entries].sort((a, b) => rank(a) - rank(b));
}

/** How many entries each element has, for the filter chips. */
export function countByElement(entries: readonly GalleryEntry[]): Record<ElementKey, number> {
  const counts: Record<ElementKey, number> = { water: 0, earth: 0, air: 0, fire: 0, aether: 0 };
  for (const e of entries) if (e.element) counts[e.element]++;
  return counts;
}

export type VideoEmbed =
  | { kind: "file"; src: string }
  | { kind: "youtube"; src: string }
  | { kind: "drive"; src: string }
  | { kind: "link"; src: string };

/**
 * How to show a hand-in's clip: an uploaded file plays in a <video>, YouTube
 * and Google Drive in their own players, anything else as a plain link.
 */
export function videoEmbed(raw: string): VideoEmbed | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  if (host.endsWith("backblazeb2.com")) return { kind: "file", src: url.toString() };
  const yt =
    host === "youtu.be"
      ? url.pathname.slice(1)
      : host === "youtube.com"
        ? (url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] ?? null)
        : null;
  if (yt && /^[A-Za-z0-9_-]{6,20}$/.test(yt)) return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${yt}` };
  const drive = host === "drive.google.com" ? url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]{10,})/)?.[1] : null;
  if (drive) return { kind: "drive", src: `https://drive.google.com/file/d/${drive}/preview` };
  return { kind: "link", src: url.toString() };
}
