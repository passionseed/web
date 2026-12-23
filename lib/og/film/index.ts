import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "@/components/hackathon/elemental/gallery/demo-day-photos";

/**
 * Share images for / and /about: Demo Day on film over the page's headline.
 * The night, the film and the words are a committed picture (home.png,
 * about.png, drawn by scripts/site-og/render.mjs). The photos are laid in when
 * someone asks, because photos of students never go in this public repo, and
 * one taken off the gallery page must leave these too.
 */
const FILM = {
  /** Left, centre, right. Only teams whose parents all said yes to photos. */
  home: ["05", "07", "02"],
  about: ["05", "12", "07"],
} as const;

export type FilmShare = keyof typeof FILM;

/** Same numbers as .film in scripts/site-og/og.html. */
const FRAME = { width: 540, height: 360, gap: 14 };
const TILT = -2.5;
const CENTRE_Y = 232;
const LAYER = { width: 1700, height: 1300 };
export const FILM_SHARE_SIZE = { width: 1200, height: 630 };

async function photo(id: string): Promise<Buffer> {
  if (!DEMO_DAY_PHOTOS.some((p) => p.id === id)) throw new Error(`photo ${id} is off the gallery`);
  const res = await fetch(demoDayPhotoUrl(id), { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`photo ${id}: ${res.status}`);
  return sharp(Buffer.from(await res.arrayBuffer())).resize(FRAME.width, FRAME.height, { fit: "cover" }).toBuffer();
}

/** Lays the photos that loaded into the film's frames. One that didn't stays a dark frame. */
export async function layFilm(base: Buffer, photos: readonly (Buffer | null)[]): Promise<Buffer> {
  const step = FRAME.width + FRAME.gap;
  const layer = await sharp({ create: { ...LAYER, channels: 4, background: "#0000" } })
    .composite(
      photos.flatMap((input, i) =>
        input
          ? [{ input, left: Math.round(LAYER.width / 2 - FRAME.width / 2 + (i - 1) * step), top: (LAYER.height - FRAME.height) / 2 }]
          : [],
      ),
    )
    .png()
    .toBuffer();
  const tilted = await sharp(layer).rotate(TILT, { background: "#0000" }).png().toBuffer({ resolveWithObject: true });
  const overlay = await sharp(tilted.data)
    .extract({
      left: Math.round(tilted.info.width / 2 - FILM_SHARE_SIZE.width / 2),
      top: Math.round(tilted.info.height / 2 - CENTRE_Y),
      ...FILM_SHARE_SIZE,
    })
    .toBuffer();
  return sharp(base).composite([{ input: overlay }]).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
}

const ready = new Map<FilmShare, Buffer>();

export async function filmShareResponse(kind: FilmShare): Promise<Response> {
  let image = ready.get(kind);
  if (!image) {
    const base = await readFile(path.join(process.cwd(), "lib/og/film", `${kind}.png`));
    const photos = await Promise.all(FILM[kind].map((id) => photo(id).catch(() => null)));
    image = await layFilm(base, photos);
    // Keep only a complete one, so a slow CDN costs one plain preview and not a day of them.
    if (photos.every(Boolean)) ready.set(kind, image);
  }
  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": ready.has(kind) ? "public, max-age=86400" : "no-store" },
  });
}
