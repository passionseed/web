import { loadOwnerConfirm } from "./owner-confirm-store";
import { parseOwnerElement, type OwnerElement } from "./owner-link";
import { QA_PICK_CLOSES_AT, qaPartsOf, qaPickOpen, type OwnerQaRecord, type OwnerQaState } from "./owner-qa";
import { googleCalendarUrl } from "./owner-qa-calendar";
import { qaLinkPath, type QaLink } from "./owner-qa-link";
import { loadOwnerQa, loadQaStaff, loadTakenQaSessions } from "./owner-qa-store";
import { linkBase } from "./registration-email";

/** The page behind the org's own Q&A link: the calendar entry points back here, where the Meet link shows. */
export const qaLinkUrl = (link: QaLink) => `${linkBase()}${qaLinkPath(link)}`;

/** What the Q&A link page shows: the same state as the owner page's picker, for one org. */
export async function loadQaLinkState(link: QaLink, session: OwnerQaRecord | null, now: Date): Promise<OwnerQaState> {
  const all = await loadTakenQaSessions();
  // The shared Meet room only for a session students see (loadTakenQaSessions has only those).
  const visible = all.some((s) => s.org === link.org);
  const staff = session ? await loadQaStaff(link.org, { fallback: visible }).catch(() => null) : null;
  return {
    open: qaPickOpen(now),
    closesAt: QA_PICK_CLOSES_AT.toISOString(),
    session: session ? { ...qaPartsOf(session.startsAt), minutes: session.minutes, startsAt: session.startsAt } : null,
    taken: all.filter((s) => s.org !== link.org).map((s) => ({ startsAt: s.startsAt, minutes: s.minutes })),
    meetUrl: staff?.meetUrl ?? null,
    host: staff?.host || null,
    googleCalendarUrl: session
      ? googleCalendarUrl({ org: link.org, startsAt: session.startsAt, minutes: session.minutes, savedAt: session.savedAt, ownerUrl: qaLinkUrl(link) })
      : null,
  };
}

/** The name at the top of the page and the element to save: the owner's confirmation first, then the link. */
export async function loadQaLinkOwner(link: QaLink): Promise<{ name: string; element: OwnerElement | null; session: OwnerQaRecord | null }> {
  const [confirm, session] = await Promise.all([loadOwnerConfirm(link.org).catch(() => null), loadOwnerQa(link.org)]);
  return {
    name: link.name ?? (confirm?.credit?.trim() || session?.name || link.org),
    element: parseOwnerElement(confirm?.element) ?? link.element ?? session?.element ?? null,
    session,
  };
}
