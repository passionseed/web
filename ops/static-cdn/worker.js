/**
 * Runs only when a file is not in the published set, for example code from a
 * release older than the last two that a tab still has open. It gets the file
 * from the site itself. Published files never reach this code.
 */
const FILE = /^\/_next\/static\/[\w./~%-]+$|\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i;

export default {
  async fetch(request, env) {
    const { pathname, search } = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
    if (!FILE.test(pathname)) return new Response(null, { status: 404 });

    const found = await fetch(env.SITE + pathname + search, { method: request.method, redirect: "manual" });
    if (found.status !== 200) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

    // Only what a browser needs: no cookies, and nothing that limits the file to one origin.
    const headers = new Headers({
      "Access-Control-Allow-Origin": "*",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of ["Content-Type", "Cache-Control", "ETag"]) {
      const value = found.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(found.body, { headers });
  },
};
