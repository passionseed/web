import { smallCover } from "@/lib/hackathon/elemental/gallery-cover";
import { getGalleryProduct } from "@/lib/hackathon/gallery";
import { cdnImage, inOurBucket } from "@/lib/media/cdn";

export const dynamic = "force-dynamic";

/**
 * A product's cover at card size. Teams uploaded what they had (one is 1.1 MB for a 350 px card).
 * Published products only, and only files in our own bucket: a team can type any address.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ teamId: string }> }): Promise<Response> {
  const { teamId } = await params;
  const url = (await getGalleryProduct(teamId))?.cover_image_url;
  if (!url || !inOurBucket(url)) return new Response(null, { status: 404 });
  try {
    return new Response(new Uint8Array(await smallCover(url, "top")), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400, s-maxage=604800" },
    });
  } catch (error) {
    console.warn(`[gallery] cover ${teamId}`, error);
    return new Response(null, { status: 302, headers: { "Cache-Control": "public, max-age=300, s-maxage=300", Location: cdnImage(url) } });
  }
}
