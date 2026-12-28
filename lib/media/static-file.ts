/**
 * Where a release's own files live. A production release publishes them to
 * Cloudflare first (ops/static-cdn) and sets STATIC_HOST; everywhere else it
 * is empty and the site serves them itself.
 */
const HOST = process.env.NEXT_PUBLIC_STATIC_HOST ?? "";

/**
 * The address of a picture in `public/`. Pictures only: other files (JSON,
 * video, scripts) are not on Cloudflare. Not for share images or anything the
 * server reads itself.
 */
export function staticFile(path: `/${string}`): string {
  return HOST + path;
}
