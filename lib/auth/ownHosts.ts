/** passionseed.org, www, staging and the previews. */
const OURS = /^(?:[a-z0-9-]+\.)?passionseed\.org$/;
const LOCAL = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

const siteUrl = (): string => process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "";

/**
 * Whether a host named in a request header is one of ours. Headers can be
 * forged, so an address is only ever built from a host on this list. This
 * computer counts while developing, or when the site itself is configured to
 * run on it (pnpm test:login).
 */
export function isOwnHost(host: string): boolean {
  if (OURS.test(host)) return true;
  if (!LOCAL.test(host)) return false;
  return process.env.NODE_ENV !== "production" || LOCAL.test(URL.canParse(siteUrl()) ? new URL(siteUrl()).host : "");
}

/** The host the browser asked for, as the proxies in front of us pass it on. */
export function requestedHost(headers: Headers): string {
  return (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
}
