/**
 * Content Security Policy, shipped as Content-Security-Policy-Report-Only.
 *
 * Report-only means browsers enforce nothing: they load everything as before
 * and only note in their own console what this policy would block.
 *
 * It has no report-uri on purpose. Each report was a billed middleware and
 * function invocation, and one font host missing from the list sent about
 * 520,000 of them in a month. Before adding reporting back, sample it or send
 * it somewhere that does not bill per request.
 *
 * Plain JS so next.config.mjs can import it.
 */

/** @type {Record<string, string[]>} */
export const CSP_DIRECTIVES = {
  "default-src": ["'self'"],
  // Next.js inlines bootstrap scripts; nonces would be needed to drop these.
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "blob:",
    "https://static.passionseed.org", // our own files on Cloudflare (ops/static-cdn)
    "https://static.cloudflareinsights.com", // app/layout.tsx analytics beacon
    "https://connect.facebook.net", // components/shift/MetaPixel.tsx
  ],
  "style-src": ["'self'", "'unsafe-inline'", "https://static.passionseed.org", "https://fonts.googleapis.com"],
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "font-src": [
    "'self'",
    "data:",
    "https://static.passionseed.org",
    "https://fonts.gstatic.com",
    "https://esm.sh", // Excalidraw's fonts on the whiteboard
  ],
  "media-src": ["'self'", "data:", "blob:", "https:"],
  "connect-src": [
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    "https://*.backblazeb2.com",
    "https://cdn.passionseed.org",
    "https://static.passionseed.org",
    "https://discord.com",
    "https://cloudflareinsights.com",
    "https://www.facebook.com",
  ],
  // Learner and gallery content embeds third-party pages (YouTube, Canva,
  // Google viewer, Figma, student demos), so any https frame is allowed.
  "frame-src": ["'self'", "https:"],
  "worker-src": ["'self'", "blob:"],
  "frame-ancestors": ["'none'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  // The sign-in form on /login goes on to Supabase, then Google or Discord.
  "form-action": ["'self'", "https://*.supabase.co", "https://accounts.google.com", "https://discord.com"],
};

/** The header value. */
export function buildContentSecurityPolicy(directives = CSP_DIRECTIVES) {
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}
