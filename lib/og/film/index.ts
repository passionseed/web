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
 *
 * If any photo is missing, the headline alone (home-plain.png, about-plain.png)
 * is sent instead of a film with holes in it. Staging and previews always send
 * that one: CSII's network resets connections to cdn.passionseed.org.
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

/** Lays the three photos into the film's frames. */
export async function layFilm(base: Buffer, photos: readonly Buffer[]): Promise<Buffer> {
  const step = FRAME.width + FRAME.gap;
  const layer = await sharp({ create: { ...LAYER, channels: 4, background: "#0000" } })
    .composite(
      photos.map((input, i) => ({
        input,
        left: Math.round(LAYER.width / 2 - FRAME.width / 2 + (i - 1) * step),
        top: (LAYER.height - FRAME.height) / 2,
      })),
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

const picture = (name: string) => readFile(path.join(process.cwd(), "lib/og/film", `${name}.png`));

const draw = async (kind: FilmShare) => layFilm(await picture(kind), await Promise.all(FILM[kind].map(photo)));

/** A photo deleted from the CDN is gone from the share image within the hour. */
const KEEP_MS = 60 * 60_000;
/** After a failure, wait this long before asking the CDN again. */
const RETRY_MS = 60_000;

const drawn = new Map<FilmShare, { image: Promise<Buffer | null>; until: number }>();

/** The film image, or null if a photo cannot be reached. Requests that arrive together share one drawing. */
function filmImage(kind: FilmShare): Promise<Buffer | null> {
  const last = drawn.get(kind);
  if (last && Date.now() < last.until) return last.image;
  const next: { image: Promise<Buffer | null>; until: number } = {
    until: Date.now() + KEEP_MS,
    image: draw(kind).catch((error) => {
      console.warn(`[og] ${kind}: no film, sending the plain image`, error);
      next.until = Date.now() + RETRY_MS;
      return null;
    }),
  };
  drawn.set(kind, next);
  return next.image;
}

export async function filmShareResponse(kind: FilmShare): Promise<Response> {
  const image = await filmImage(kind);
  if (image) {
    return new Response(new Uint8Array(image), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": `public, max-age=${KEEP_MS / 1000}` },
    });
  }
  const plain = await sharp(await picture(`${kind}-plain`)).jpeg({ quality: 86 }).toBuffer();
  return new Response(new Uint8Array(plain), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" } });
}
