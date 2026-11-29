import type { FunnelEventData } from "./funnel";

/**
 * The Elemental landing page A/B test (/hackathon/elemental), live until
 * sign-up closes on Fri 4 Dec 2026.
 *
 * - A: the page as it was on main on 29 Nov 2026
 *   (components/hackathon/elemental/classic/ElementalLandingClassic.tsx).
 * - B: the remake (components/hackathon/elemental/ElementalLanding.tsx).
 *
 * proxy.ts puts each new visitor of the page in A or B at random, 50/50, and
 * keeps them there for 30 days with the el_ab cookie. The page renders the
 * visitor's variant, and /api/hackathon/track-event stamps it on every
 * elemental_funnel event the browser sends afterwards (landing, sign-up,
 * pay), so the admin page can compare how far each half gets. The variant
 * is read from the cookie on the server, never from the event body.
 *
 * ?ab=a or ?ab=b previews a variant for checking it by eye. proxy.ts sets
 * "qa-a" or "qa-b" for the browser session and redirects to the same address
 * without ?ab=, so a link copied from the address bar never forces a variant
 * on someone else. A preview renders that variant but is never counted: its
 * events carry no variant, and carry preview: true instead, so the admin page
 * leaves that browser out of the test altogether (even if it had been counted
 * before it previewed).
 *
 * To end the test: set AB_TEST_ON to false and AB_FALLBACK to the winner.
 * Then proxy.ts assigns nothing, everyone sees AB_FALLBACK, and no event is
 * tagged, whatever cookie a browser still holds.
 */

export const AB_COOKIE = "el_ab";

export type AbVariant = "a" | "b";

/** Whether the test is running. */
export const AB_TEST_ON: boolean = true;

/** What everyone sees when the test is off, and anyone who reaches the page without a cookie. */
export const AB_FALLBACK: AbVariant = "b";

/** The only page the test runs on: the routing path proxy.ts compares against. */
export const AB_PAGE_PATH = "/hackathon/elemental";

/** How long a visitor keeps their variant, in seconds (30 days). A preview lasts only until the browser closes. */
export const AB_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

/**
 * Read the el_ab cookie. "a" and "b" are real assignments (counted); "qa-a"
 * and "qa-b" are ?ab= previews (shown, never counted). Anything else is null.
 */
export function parseAbCookie(value: string | undefined): { variant: AbVariant; counted: boolean } | null {
  switch (value) {
    case "a":
    case "b":
      return { variant: value, counted: true };
    case "qa-a":
      return { variant: "a", counted: false };
    case "qa-b":
      return { variant: "b", counted: false };
    default:
      return null;
  }
}

/**
 * The el_ab value to set for this page request, or null to leave the cookie
 * as it is. ?ab=a or ?ab=b forces a preview ("qa-a" or "qa-b"). A valid
 * cookie stays. Anyone else gets "a" when rand (0 to 1) is under 0.5,
 * otherwise "b".
 */
export function pickAbCookie(current: string | undefined, abParam: string | null, rand: number): string | null {
  if (abParam === "a" || abParam === "b") return `qa-${abParam}`;
  if (parseAbCookie(current)) return null;
  return rand < 0.5 ? "a" : "b";
}

/** Whether an el_ab value is a ?ab= preview ("qa-a" or "qa-b"). */
export function isAbPreview(value: string | undefined): boolean {
  return parseAbCookie(value)?.counted === false;
}

/** The variant the page renders for this cookie: AB_FALLBACK when the test is off or the cookie is missing or invalid. */
export function abVariantToShow(cookieValue: string | undefined, testOn: boolean = AB_TEST_ON): AbVariant {
  if (!testOn) return AB_FALLBACK;
  return parseAbCookie(cookieValue)?.variant ?? AB_FALLBACK;
}

/**
 * A cleaned funnel event with the variant from the el_ab cookie, when that
 * cookie is a counted assignment and the test is on, or preview: true when it
 * is a ?ab= preview. Any variant or preview already on the event is dropped
 * first: the browser never chooses them.
 */
export function tagVariant(
  event: FunnelEventData,
  cookieValue: string | undefined,
  testOn: boolean = AB_TEST_ON
): FunnelEventData {
  const tagged: FunnelEventData = { ...event };
  delete tagged.variant;
  delete tagged.preview;
  const ab = testOn ? parseAbCookie(cookieValue) : null;
  if (ab?.counted) tagged.variant = ab.variant;
  else if (ab) tagged.preview = true;
  return tagged;
}
