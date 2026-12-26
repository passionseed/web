import { BadCover, smallCover } from "@/lib/hackathon/elemental/gallery-cover";
import { getGalleryEntry } from "@/lib/supabase/elemental-gallery";

export const dynamic = "force-dynamic";

/**
 * A project's cover at tile size. Teams uploaded what they had (up to 4.7 MB
 * each, 69 MB for the whole gallery), too heavy for a phone. Only approved
 * entries have one, so hiding a project hides its cover within the day.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const url = (await getGalleryEntry(id).catch(() => null))?.coverImageUrl;
  if (!url) return new Response(null, { status: 404 });
  try {
    return new Response(new Uint8Array(await smallCover(url)), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    });
  } catch (error) {
    console.warn(`[gallery] cover ${id}`, error);
    // Cached for a few minutes, so a bad file is not fetched again on every visit.
    const headers = { "Cache-Control": "public, max-age=300, s-maxage=300" };
    // A file we refuse to open is not handed to a visitor's phone either.
    if (error instanceof BadCover) return new Response(null, { status: 404, headers });
    return new Response(null, { status: 302, headers: { ...headers, Location: url } });
  }
}
