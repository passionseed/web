import { PORT_GUIDES, portGuidePath } from "@/lib/content/port-guides";
import { SHIFT_COHORTS } from "@/lib/content/shift-cohort";

/**
 * Links people share in chats, and Thai text that gets stuck to the end of them.
 *
 * LINE and others take everything after a link as part of it: "passionseed.org/radar ดูนี่"
 * arrives as /radar%20ดูนี่. The proxy sends those to the page before the Thai text.
 *
 * Only addresses on this list are cut, so a route whose own address can hold Thai (such as
 * /communities/[slug]) keeps working: leave those out. A page that is missing here only means
 * its broken links get the not-found page.
 *
 * "*" is one id or token that only the database knows; its page says so when it doesn't exist.
 * Where the code knows every address (SHIFT rounds, guides, quiz results), list them instead.
 * pasted-thai.test.ts checks that each line is a route in app/.
 */
export const SHARED_PAGES = [
  "/",
  "/about",
  "/contact",
  "/faculty-radar",
  "/faculty-radar/cs",
  "/faculty-radar/cs/*",
  "/internship",
  "/login",
  "/pathlab",
  "/pathlab/for-parents",
  "/pathlab/partner",
  "/port",
  ...PORT_GUIDES.map(portGuidePath),
  "/projectseed",
  "/projectseed/parents",
  "/radar",
  "/radar/*",
  "/radar/skills/*",
  "/support",
  "/talent",
  "/techseed",
  "/whiteboard",
  // SHIFT, SHIFT High and Request for Winners
  "/shift",
  ...SHIFT_COHORTS.map((cohort) => `/shift/${cohort.round}`),
  "/shift/island/guide",
  "/shift/island/parent/*",
  "/shift/join/*",
  "/shift/parent/*",
  "/shift/seedstack/guide",
  "/shift/seedstack/parent/*",
  "/shift-high",
  "/request-for-winners",
  "/request-for-winners/parent",
  "/request-for-winners/pay/*",
  "/request-for-winners/welcome",
  // Hackathon
  "/hackathon",
  "/hackathon/elemental",
  "/hackathon/elemental/airgradient",
  "/hackathon/elemental/airgradient/claim",
  "/hackathon/elemental/calendar",
  "/hackathon/elemental/certificate",
  "/hackathon/elemental/demo-day",
  "/hackathon/elemental/demo-day/guest",
  "/hackathon/elemental/demo-day/parent/*",
  "/hackathon/elemental/gallery",
  "/hackathon/elemental/gallery/*",
  "/hackathon/elemental/guidebook",
  "/hackathon/elemental/home",
  "/hackathon/elemental/mentors",
  "/hackathon/elemental/parent",
  "/hackathon/elemental/parent/*",
  "/hackathon/elemental/press",
  "/hackathon/elemental/problems",
  "/hackathon/elemental/qa",
  "/hackathon/elemental/quiz",
  "/hackathon/elemental/quiz/earth",
  "/hackathon/elemental/quiz/fire",
  "/hackathon/elemental/quiz/water",
  "/hackathon/elemental/quiz/air",
  "/hackathon/elemental/quiz/aether",
  "/hackathon/elemental/sponsor",
  "/hackathon/elemental/teacher",
  "/hackathon/elemental/teacher/*",
  "/hackathon/elemental/terms",
  "/hackathon/gallery",
  "/hackathon/gallery/*",
  "/hackathon/island",
  "/hackathon/island/learn",
  "/hackathon/join",
  "/hackathon/join/*",
  "/hackathon/join/*/hand-in",
  "/hackathon/join/*/questions",
  "/hackathon/join/*/share",
  "/hackathon/join/*/team",
  "/hackathon/mentor/login",
  "/hackathon/register/invite/*",
  "/hackathon/register/link/*",
  // Pay, plan and report links
  "/pay/*",
  "/plan",
  "/plan/*",
  "/report/*",
];

const SHARED_PAGE = new RegExp(`^(?:${SHARED_PAGES.map((page) => page.replaceAll("*", "[A-Za-z0-9_-]+")).join("|")})$`);

/** What can sit between a link and the text after it: spaces, a slash, zero-width marks, punctuation. Not "-" or "_", which can end a token. */
const GLUE = /[\s​-‍/.,:;!?()[\]"'“”‘’…]+$/;

/** The shared page a decoded path starts with, when Thai text is stuck to its end; null otherwise. */
export function pageBeforeThai(path: string): string | null {
  const thaiAt = path.search(/[฀-๿]/);
  if (thaiAt === -1) return null;
  const page = path.slice(0, thaiAt).replace(GLUE, "") || "/";
  return SHARED_PAGE.test(page) ? page : null;
}
