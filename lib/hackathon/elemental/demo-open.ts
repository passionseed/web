/**
 * Whether the made-up pay page (/hackathon/join/demo) opens here: local dev,
 * a Vercel preview, or a CSII preview, so a reviewer can open it from a pull
 * request. CSII serves each pull request and staging from a Tailscale origin
 * (NEXT_PUBLIC_SITE_URL is https://<host>.ts.net:<port>, see
 * docs/operations/DEPLOYMENT_SETUP.md), which production never is.
 */
export function payDemoOpen(env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV === "development" || env.VERCEL_ENV === "preview") return true;
  return /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.ts\.net(:\d+)?\/?$/i.test(env.NEXT_PUBLIC_SITE_URL ?? "");
}
