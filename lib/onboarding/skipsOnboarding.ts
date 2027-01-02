import { routingPathname } from "@/lib/routing/routing-path";

/**
 * Pages a signed-in person may open without finishing /onboard. Each entry
 * covers the page itself and everything under it, never a look-alike such as
 * /whiteboards or /hackathon-old.
 */
const OPEN_BEFORE_ONBOARDING = [
  // The onboard itself, and the plumbing around it. /login only sends a
  // signed-in person on to their `next`, with this same rule; gating it lost
  // the page they asked for.
  "/onboard",
  "/login",
  "/auth",
  "/api",
  "/_next",
  // SHIFT applicants never do the full onboard, so no /shift page may bounce
  // them (or a friend applying on the same phone). This also covers the school
  // proposal forwarded to teachers and parents with a half-finished account.
  "/shift",
  // SHIFT High alumni signed up through SHIFT and never onboarded. Its pages
  // check sign-in and team membership themselves (PS-343).
  "/shift-high",
  // Board and hackathon share links open from Discord or a chat, often with a
  // fresh account and no profile row; a bounce drops the link they came for.
  // These pages check access themselves (board membership, hackathon session).
  "/whiteboard",
  "/hackathon",
  // Career Radar is public, and its links carry utm tags the page reads in
  // the browser: a bounce would drop them. /r is its short links.
  "/radar",
  "/r",
];

/**
 * Whether `destination` opens without the /onboard detour. The one rule for
 * all three places that could send someone there: the proxy (a pathname), and
 * /auth/callback and /login (a `next` that may carry a query or a hash). If
 * they disagree, logging in drops people on /onboard instead of the page they
 * came for (PS-377).
 *
 * Matches the decoded routing path and refuses dot segments, so a look-alike
 * such as /whiteboard/%2e%2e/dashboard still meets the gate.
 */
export function skipsOnboarding(destination: string): boolean {
  const path = routingPathname(destination.split(/[?#]/)[0]);
  if (path.split("/").some((segment) => segment === "." || segment === "..")) return false;
  return OPEN_BEFORE_ONBOARDING.some((page) => path === page || path.startsWith(`${page}/`));
}
