import sharp from "sharp";

import { HANDIN_UPLOADS } from "./handin-uploads";

/** Twice the widest tile on the gallery page. */
const WIDTH = 720;
/** A 50-megapixel photo, the most a phone takes. A small file can still unpack into far more. */
const MAX_PIXELS = 50_000_000;

/** The file itself is no good: too heavy, too many pixels, or not a picture. */
export class BadCover extends Error {}

/** Reads a response, giving up as soon as it passes `max` bytes. The length header can be missing or wrong. */
export async function readCapped(res: Response, max: number): Promise<Buffer> {
  if (Number(res.headers.get("content-length") ?? 0) > max) throw new BadCover("file too large");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = res.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new BadCover("file too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/**
 * A project's cover at tile size, as WebP. The upload was checked when the team
 * handed it in, but its storage link stays writable for a while after, so the
 * size limit is enforced again here.
 */
export async function smallCover(url: string, position: "centre" | "top" = "centre"): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" });
  if (!res.ok) throw new Error(`cover ${res.status}`);
  const file = await readCapped(res, HANDIN_UPLOADS.cover.maxBytes);
  return sharp(file, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize(WIDTH, (WIDTH * 9) / 16, { fit: "cover", position, withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer()
    .catch((error: Error) => {
      throw new BadCover(error.message);
    });
}
