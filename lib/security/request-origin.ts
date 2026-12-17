const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * The origin the browser sees. Behind a proxy that names the host (Vercel, and
 * CSII's gateway for staging and previews), the forwarded host and protocol.
 * Next's standalone server builds `request.url` from its own listen address,
 * so on CSII it reads `https://0.0.0.0:3000` whatever the site's address is.
 * A browser cannot set these headers on a cross-site request without CORS, so
 * they cannot be used to pass the same-origin check below.
 */
export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (!host) return url.origin;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = proto === "http" || proto === "https" ? proto : url.protocol.slice(0, -1);
  return new URL(`${protocol}://${host}`).origin;
}

/** Admin mutations use session cookies, so browser requests must be same-origin. */
export function isTrustedAdminRequest(request: Request): boolean {
  if (SAFE_METHODS.has(request.method)) return true;
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const source = origin ?? referer;
  if (!source || request.headers.get("sec-fetch-site") === "cross-site") return false;
  try {
    return new URL(source).origin === requestOrigin(request);
  } catch {
    return false;
  }
}
