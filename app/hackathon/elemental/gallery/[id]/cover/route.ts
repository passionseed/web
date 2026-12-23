import sharp from "sharp";

import { getGalleryEntry } from "@/lib/supabase/elemental-gallery";

export const dynamic = "force-dynamic";

/** Twice the widest tile on the gallery page. */
const WIDTH = 720;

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
    const upload = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!upload.ok) throw new Error(`cover ${upload.status}`);
    const small = await sharp(Buffer.from(await upload.arrayBuffer()))
      .rotate()
      .resize(WIDTH, (WIDTH * 9) / 16, { fit: "cover", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    return new Response(new Uint8Array(small), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    });
  } catch (error) {
    console.warn(`[gallery] cover ${id}: sending the upload itself`, error);
    return Response.redirect(url, 302);
  }
}
