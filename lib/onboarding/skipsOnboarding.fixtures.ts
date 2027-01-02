/**
 * Destinations for the tests of the onboarding rule. The proxy, /auth/callback
 * and /login each run every one of these, so the three can't drift apart.
 * All tokens are made up.
 */
export const OPEN_DESTINATIONS = [
  "/shift",
  "/shift?round=4",
  "/shift/island",
  "/shift/seedstack",
  "/shift-high",
  "/shift-high?utm_source=line",
  "/shift-high/team",
  "/shift-high/team?from=discord",
  "/shift-high/team/join/0123456789abcdef0123456789abcdef",
  "/shift-high/team/join/0123456789abcdef0123456789abcdef?from=line",
  "/shift-high/map",
  "/whiteboard",
  "/whiteboard?new=1",
  "/whiteboard/0b0e7a52-0000-4000-8000-000000000000?view=team",
  "/whiteboard/join/0123456789abcdef0123456789abcdef",
  "/hackathon",
  "/hackathon?utm_source=ig",
  "/hackathon/elemental/home",
  "/radar",
  "/radar?utm_source=ig-bio&utm_medium=bio",
  "/radar/keep?from=quiz",
];

/** Only a `next` can carry a hash: the browser never sends one to the proxy. */
export const OPEN_DESTINATIONS_WITH_HASH = [
  "/shift#apply",
  "/shift-high#join",
  "/shift-high/team#board",
  "/shift-high/team?from=discord#board",
  "/whiteboard#latest",
  "/hackathon#faq",
  "/radar#careers",
];

/** Ordinary pages, and look-alikes of the open ones. */
export const GATED_DESTINATIONS = [
  "/dashboard",
  "/dashboard?tab=shift",
  "/dashboard?back=/shift-high/team",
  "/map/abc",
  "/shifty",
  "/shift-highfoo",
  "/shift-highs/team",
  "/whiteboards",
  "/hackathon-old",
  "/radarx",
];

/** Dressed up as an open page, but the router or the browser may read them as /dashboard. */
export const ESCAPED_LOOKALIKES = [
  "/whiteboard/..%2Fdashboard",
  "/shift-high/%2e%2e%2fdashboard",
  "/hackathon/%252e%252e%252fdashboard",
  "/shift/..%2Fdashboard",
  "/radar/..%2Fdashboard",
];

/** The URL parser folds these before the proxy sees them, so only a raw `next` can carry them. */
export const DOT_SEGMENT_LOOKALIKES = [
  "/whiteboard/%2e%2e/dashboard",
  "/whiteboard/../dashboard",
  "/shift-high/./../dashboard",
  "/shift/%2E%2E/dashboard?next=/shift",
];
