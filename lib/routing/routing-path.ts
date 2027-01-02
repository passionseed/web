/** decodeURIComponent that keeps any escape it cannot decode, instead of throwing. */
function decodeLeniently(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    // One bad escape (e.g. "%zz") must not hide the rest of the path.
    return path.replace(/%[0-9a-f]{2}/gi, (escape) => {
      try {
        return decodeURIComponent(escape);
      } catch {
        return escape;
      }
    });
  }
}

/**
 * The path as Next's router matches it. Next decodes percent-escapes before
 * it picks a route, so /%61dmin/users and /admin%2Fusers both render
 * app/admin/users, while request.nextUrl.pathname keeps the escapes. Route
 * checks that guard something (the admin gate, the admin no-store rule) must
 * use this. Decoding repeats (at most three passes) and repeated slashes
 * collapse: either can only make a path look more like a guarded one, so the
 * checks fail closed.
 */
export function routingPathname(pathname: string): string {
  let path = pathname;
  for (let pass = 0; pass < 3; pass += 1) {
    const decoded = decodeLeniently(path);
    if (decoded === path) break;
    path = decoded;
  }
  return path.replace(/\/{2,}/g, "/");
}
