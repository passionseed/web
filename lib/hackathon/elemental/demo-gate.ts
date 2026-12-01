/**
 * Whether the made-up demo pages (/hackathon/join/demo, /hackathon/elemental/home/demo,
 * /hackathon/elemental/parent/demo, ...) may render: local dev, a Vercel
 * preview, or a CSII pull request preview. Never production or staging. Demo
 * pages save nothing and read no real data.
 *
 * A CSII preview answers at https://pr-<number>.passionseed.org, but it is
 * built with NEXT_PUBLIC_SITE_URL set to its tailnet origin,
 * https://<host>.ts.net:<20000 + number> (ops/csii-web/sync.py), with
 * NODE_ENV=production and no VERCEL_ENV. Both count. Staging is served from
 * the same tailnet host on a port below 20000 (STAGING_PORT), so it stays shut.
 */
export const CSII_PREVIEW_BASE_PORT = 20000;

function csiiTailnetPreview(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.ts\.net$/i.test(url.hostname)) return false;
  if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) return false;
  const port = Number(url.port);
  return Number.isInteger(port) && port > CSII_PREVIEW_BASE_PORT && port <= 65535;
}

export function demoPagesAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV === "development" || env.VERCEL_ENV === "preview") return true;
  const site = env.NEXT_PUBLIC_SITE_URL ?? "";
  return /^https:\/\/pr-\d+\.passionseed\.org\/?$/.test(site) || csiiTailnetPreview(site);
}
