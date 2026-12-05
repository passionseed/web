/**
 * Content Security Policy, shipped as Content-Security-Policy-Report-Only.
 *
 * Report-only means browsers enforce nothing: they load everything as before
 * and send a report to /api/csp-report for anything this policy would block.
 * Read those reports (server logs, "[csp]") for a couple of weeks, widen the
 * list for anything legitimate (Supabase, Discord OAuth, payment QR images,
 * analytics, media hosts, embeds), and only then consider enforcing it.
 *
 * Plain JS so next.config.mjs can import it.
 */

export const CSP_REPORT_PATH = "/api/csp-report";

/** @type {Record<string, string[]>} */
export const CSP_DIRECTIVES = {
  "default-src": ["'self'"],
  // Next.js inlines bootstrap scripts; nonces would be needed to drop these.
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "blob:",
    "https://static.cloudflareinsights.com", // app/layout.tsx analytics beacon
    "https://connect.facebook.net", // components/shift/MetaPixel.tsx
  ],
  "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
  "media-src": ["'self'", "data:", "blob:", "https:"],
  "connect-src": [
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    "https://*.backblazeb2.com",
    "https://cdn.passionseed.org",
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
  "form-action": ["'self'"],
};

/** The header value, with the reporting endpoint appended. */
export function buildContentSecurityPolicy(directives = CSP_DIRECTIVES) {
  const parts = Object.entries(directives).map(
    ([name, sources]) => `${name} ${sources.join(" ")}`,
  );
  parts.push(`report-uri ${CSP_REPORT_PATH}`);
  return parts.join("; ");
}
