import { trirong } from "../fonts";
import { ElementalExperience } from "./ElementalExperience";

/**
 * Variant A of the Elemental landing A/B test (lib/hackathon/elemental/ab.ts):
 * a copy of the page on main as of 29 Nov 2026, so the test compares the old
 * page with the remake (variant B, ../ElementalLanding). Delete the losing
 * variant after the test.
 *
 * This folder holds main's versions of only the files the remake changed
 * (plus ScrollHookStatement, see 2); everything else is imported from ../,
 * where it is unchanged since main. scrub-dissolve.ts and pixel-art.tsx did
 * change on the remake's branch, but only by moving code and adding options,
 * so they behave as on main and are imported from where they are.
 *
 * Deviations from main, besides import paths:
 * 1. Payment: main's sign-up section said one person signs everyone up and
 *    pays for the group in one transfer, which is no longer true: each person
 *    signs up and pays. The heading, the ฿149 line's last clause and steps 01
 *    and 02 now use the remake's words for the same facts (../JoinSection.tsx),
 *    so A doesn't lose sign-ups to a promise the form breaks. Layout and every
 *    other line are main's.
 * 2. Reduced motion: for visitors with reduced motion on, main's page failed
 *    to hydrate (framer-motion's useReducedMotion reads the media query during
 *    hydration), and in development it then crashed: ScrollHookStatement threw
 *    "Target ref is defined but not hydrated". Every copy here uses
 *    useReducedMotionSafe (../use-reduced-motion) instead, and
 *    ScrollHookStatement is copied here only to make that switch.
 */
export function ElementalLandingClassic({ joinHref, open, shareLive = false }: { joinHref: string; open: boolean; shareLive?: boolean }) {
  return (
    // display: contents keeps the wrapper out of the layout; the attribute tells the variants apart.
    <div data-elemental-variant="a" style={{ display: "contents" }}>
      <ElementalExperience joinHref={joinHref} open={open} fontClassName={trirong.variable} shareLive={shareLive} />
    </div>
  );
}
