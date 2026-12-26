import { FILM_SHARE_SIZE, filmShareResponse } from "@/lib/og/film";

export const alt = "SHIFT: 7 วัน ปั้น 1 โปรเจกต์จริง";
export const size = FILM_SHARE_SIZE;
export const contentType = "image/jpeg";
/** Drawn when asked: a build must not depend on the photo CDN. */
export const dynamic = "force-dynamic";

export default function Image() {
  return filmShareResponse("shift");
}
