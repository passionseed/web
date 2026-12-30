const PUBLIC_ROUTE_PREFIXES = [
  // Crawler files. Behind the login wall, search engines and AI answer
  // engines got the sign-in page instead of the rules and the page list.
  "/robots.txt",
  "/sitemap.xml",
  "/llms.txt",
  // The home page's share image (app/opengraph-image.tsx), fetched by LINE and Facebook.
  "/opengraph-image",
  "/login",
  "/auth",
  // Someone who forgot their password is signed out by definition. The login page links here,
  // and the wall used to send them straight back to it.
  "/forgot-password",
  "/reset-password",
  "/api/auth/forgot-password",
  "/download",
  "/hackathon",
  "/hackathon-old",
  "/request-for-winners",
  // Shift[High], the paid page of the same program: read before anyone has an account.
  "/shift-high",
  "/api/hackathon",
  "/app/beta",
  "/expert-interview",
  "/api/expert-interview",
  "/about",
  // App Store / legal pages must be reachable without sign-in (Guideline 1.5)
  "/support",
  "/contact",
  "/privacy",
  "/terms",
  "/tos",
  "/cookies",
  "/link",
  // Elemental live room (word cloud + reactions on the projector), no sign-in.
  "/live",
  "/experimental-graphic",
  "/experimental-wall",
  "/business-model-canvas",
  "/radar",
  "/plan",
  // Made-up people only, and a 404 outside dev and pull request previews (app/me/demo). /me itself needs a session.
  "/me/demo",
  "/qr",
  "/pay",
  // Company details for suppliers who issue our tax invoices. They have no account.
  "/tax-invoice",
  "/api/trials",
  "/faculty-radar",
  "/api/cron/parent-pathlab-updates",
  "/api/cron/brain-sync",
  "/api/cron/meta-marketing-sync",
  "/fireball",
  "/techseed",
  "/api/techseed",
  "/projectseed",
  "/talent",
  // BAScii internship listing: students open it from the Year 1 group, signed out.
  "/internship",
  "/map",
  "/pathlab",
  "/shift",
  "/slide",
  "/worksheet",
  "/tips",
  // Portfolio guides: the written versions of the Instagram tips.
  "/port",
  // Marketing Studio: noindex export pages for social posts, public copy only
  "/studio",
  // SHIFT rounds: public certificate verify page + share images, and two API
  // routes that authenticate themselves (bearer token / health probe).
  "/c",
  "/api/shift/transcribe",
  "/api/shift/cert-health",
  // The SHIFT island picture checks the session itself and answers 401, not
  // a login redirect an <img> cannot follow.
  "/api/shift/island",
  // Admin link-preview cards: metadata and a poster only, no admin data.
  "/link-preview",
  // The platform preview (app/next): made-up people only, and its layout answers 404 outside dev and previews.
  "/next",
  // Share links must render for chat link previews; signing in happens on the way in.
  "/whiteboard/join",
] as const;

export function isPublicRoute(pathname: string): boolean {
  // Query strings are not part of the route (e.g. "/plan?entry=...").
  const path = pathname.split("?")[0];
  return (
    path === "/" ||
    path.endsWith(".md") ||
    PUBLIC_ROUTE_PREFIXES.some(
      (prefix) => path === prefix || path.startsWith(prefix + "/")
    )
  );
}
