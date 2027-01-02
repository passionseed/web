/** Pages people log in from, for the tests of /auth/callback, /login and the proxy. Tokens are made up. */
export const DESTINATIONS = [
  "/me",
  "/dashboard",
  "/dashboard?tab=work",
  "/map/abc",
  "/communities/design",
  "/seeds/pathlab/abc?day=2",
  "/shift/island",
  "/shift-high/team",
  "/shift-high/team?from=discord",
  "/shift-high/team/join/0123456789abcdef0123456789abcdef",
  "/shift-high/map",
  "/whiteboard",
  "/whiteboard/0b0e7a52-0000-4000-8000-000000000000?view=team",
  "/whiteboard/join/0123456789abcdef0123456789abcdef",
  "/hackathon/elemental/home",
  "/hackathon-old",
  "/radar?utm_source=ig-bio&utm_medium=bio",
];

/** Only a `next` can carry a hash: the browser never sends one to the proxy. */
export const DESTINATIONS_WITH_HASH = ["/shift-high/team?from=discord#board", "/whiteboard#latest", "/me#work"];
