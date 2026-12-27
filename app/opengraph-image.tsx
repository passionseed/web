import { FILM_SHARE_SIZE, filmShareResponse } from "@/lib/og/film";

export const alt = "passionseed: มาสร้างของจริง";
export const size = FILM_SHARE_SIZE;
export const contentType = "image/jpeg";
/** Drawn when asked: a build must not depend on the photo CDN. */
export const dynamic = "force-dynamic";

export default function Image() {
  return filmShareResponse("home");
}
