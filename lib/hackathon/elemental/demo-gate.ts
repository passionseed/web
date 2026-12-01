/**
 * Whether the made-up demo pages (/hackathon/join/demo, /hackathon/elemental/home/demo,
 * /hackathon/elemental/parent/demo, ...) may render: local dev, a Vercel
 * preview, or a CSII pull request preview (https://pr-<number>.passionseed.org,
 * built with NODE_ENV=production and no VERCEL_ENV). Never production or
 * staging. Demo pages save nothing and read no real data.
 */
export function demoPagesAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV === "development" || env.VERCEL_ENV === "preview") return true;
  return /^https:\/\/pr-\d+\.passionseed\.org\/?$/.test(env.NEXT_PUBLIC_SITE_URL ?? "");
}
