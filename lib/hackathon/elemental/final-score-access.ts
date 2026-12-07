import { allTeamsJudges, judgeElements, orgJudge, type JudgeKey } from "./final-score";
import { loadOwnerConfirm } from "./owner-confirm-store";
import { loadJudge } from "./owner-judge-store";
import { linkSecret, parseOwnerElement, verifyOwnerLink, type OwnerElement } from "./owner-link";
import { readOwnerToken } from "./owner-session";

/**
 * Who may score on the judge page (HAC-107). Identity comes only from what the
 * server can check: the owner's signed session cookie, or the signed owner link
 * (?o=<org>&el=<element>&s=<signature>) staff already send. Never from a field
 * in the request body.
 *
 * An org may score when it said it judges (confirmation form, roles.judge),
 * picked a judging slot, or is on ELEMENTAL_FINAL_JUDGES_ALL_TEAMS. Mentors who
 * only mentor can't. It scores its own element's handed-in teams; an org on the
 * all-teams list scores every handed-in team.
 */

export type ScoringJudge = { org: string; element: OwnerElement | null; judge: JudgeKey; elements: OwnerElement[] | "all" };
export type JudgeAccess = { kind: "judge"; judge: ScoringJudge } | { kind: "signed-out" } | { kind: "not-judge"; org: string };
export type SignedLink = { o?: unknown; el?: unknown; s?: unknown };

/** The signed link, when it verifies; it wins over a cookie so the link staff sent decides the element. */
function fromLink(link: SignedLink | null | undefined): { org: string; element: OwnerElement | null } | null {
  if (!link || typeof link.o !== "string") return null;
  const element = link.el === undefined || link.el === "" ? null : parseOwnerElement(link.el);
  if (link.el !== undefined && link.el !== "" && !element) return null;
  // Current key only: the legacy dev key (owner-link.ts) can't sign a judge.
  return verifyOwnerLink(link.o, element, link.s, linkSecret()) ? { org: link.o, element } : null;
}

function identity(session: string | undefined, link: SignedLink | null | undefined): { org: string; element: OwnerElement | null } | null {
  return fromLink(link) ?? readOwnerToken("session", session);
}

export async function resolveScoringJudge(input: { session?: string; link?: SignedLink | null }): Promise<JudgeAccess> {
  const who = identity(input.session, input.link);
  if (!who) return { kind: "signed-out" };
  const allTeams = allTeamsJudges().has(who.org);
  if (!allTeams) {
    const [confirm, slot] = await Promise.all([loadOwnerConfirm(who.org).catch(() => null), loadJudge(who.org).catch(() => null)]);
    if (!confirm?.roles.judge && !slot) return { kind: "not-judge", org: who.org };
  }
  return { kind: "judge", judge: { org: who.org, element: who.element, judge: orgJudge(who.org), elements: judgeElements({ element: who.element, allTeams }) } };
}
