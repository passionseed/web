import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "@/components/hackathon/elemental/gallery/demo-day-photos";

/**
 * Share images for /, /about and /shift: Demo Day on film with the page's
 * headline. The night, the film and the words are a committed picture (home.png,
 * about.png, shift.png, drawn by scripts/site-og/render.mjs). The photos are laid in when
 * someone asks, because photos of students never go in this public repo, and
 * one taken off the gallery page must leave these too.
 *
 * If any photo is missing, the headline alone (home-plain.png and so on)
 * is sent instead of a film with holes in it. Staging and previews always send
 * that one: CSII's network resets connections to cdn.passionseed.org.
 */
interface Film {
  /** In film order. Only teams whose parents all said yes to photos. */
  photos: readonly [string, string, string];
  frame: { width: number; height: number };
  /** Sideways (.film in scripts/site-og/og.html) or top to bottom (.reel). Same numbers as there. */
  runs: "across" | "down";
  tilt: number;
  centre: { x: number; y: number };
}

const ACROSS = { frame: { width: 540, height: 360 }, runs: "across", tilt: -2.5, centre: { x: 600, y: 232 } } as const;

const FILM = {
  home: { photos: ["05", "07", "02"], ...ACROSS },
  about: { photos: ["05", "12", "07"], ...ACROSS },
  shift: { photos: ["02", "06", "08"], frame: { width: 492, height: 328 }, runs: "down", tilt: 6, centre: { x: 900, y: 315 } },
} as const satisfies Record<string, Film>;

export type FilmShare = keyof typeof FILM;

const GAP = 14;
/** Holds three frames either way, and the whole image once tilted. */
const LAYER = 1900;
export const FILM_SHARE_SIZE = { width: 1200, height: 630 };

async function photo(id: string, frame: Film["frame"]): Promise<Buffer> {
  if (!DEMO_DAY_PHOTOS.some((p) => p.id === id)) throw new Error(`photo ${id} is off the gallery`);
  const res = await fetch(demoDayPhotoUrl(id), { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`photo ${id}: ${res.status}`);
  return sharp(Buffer.from(await res.arrayBuffer())).resize(frame.width, frame.height, { fit: "cover" }).toBuffer();
}

/** Lays the three photos into the film's frames. */
export async function layFilm(base: Buffer, photos: readonly Buffer[], { frame, runs, tilt, centre }: Film = FILM.home): Promise<Buffer> {
  const step = (runs === "across" ? frame.width : frame.height) + GAP;
  const layer = await sharp({ create: { width: LAYER, height: LAYER, channels: 4, background: "#0000" } })
    .composite(
      photos.map((input, i) => {
        const along = (i - 1) * step;
        return {
          input,
          left: (LAYER - frame.width) / 2 + (runs === "across" ? along : 0),
          top: (LAYER - frame.height) / 2 + (runs === "down" ? along : 0),
        };
      }),
    )
    .png()
    .toBuffer();
  const tilted = await sharp(layer).rotate(tilt, { background: "#0000" }).png().toBuffer({ resolveWithObject: true });
  const overlay = await sharp(tilted.data)
    .extract({
      left: Math.round(tilted.info.width / 2 - centre.x),
      top: Math.round(tilted.info.height / 2 - centre.y),
      ...FILM_SHARE_SIZE,
    })
    .toBuffer();
  return sharp(base).composite([{ input: overlay }]).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
}

const picture = (name: string) => readFile(path.join(process.cwd(), "lib/og/film", `${name}.png`));

async function draw(kind: FilmShare): Promise<Buffer> {
  const film = FILM[kind];
  return layFilm(await picture(kind), await Promise.all(film.photos.map((id) => photo(id, film.frame))), film);
}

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
