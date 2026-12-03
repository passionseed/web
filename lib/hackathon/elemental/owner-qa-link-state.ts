import { loadOwnerConfirm } from "./owner-confirm-store";
import type { JudgeRecord } from "./owner-judge";
import { loadJudge, loadJudgeSlots } from "./owner-judge-store";
import { PREVIEW_ORG, type LinkPageState } from "./owner-link-page";
import { parseOwnerElement } from "./owner-link";
import type { OwnerQaRecord } from "./owner-qa";
import { googleCalendarUrl } from "./owner-qa-calendar";
import { LINK_ROLES, qaLinkPath, type LinkRole, type QaLink } from "./owner-qa-link";
import { loadOwnerQa, loadQaStaff, loadTakenQaSessions } from "./owner-qa-store";
import { ownerUploadsAllowed } from "./owner-register-store";
import { linkBase } from "./registration-email";

/** The page behind the org's own link: the calendar entries point back here, where the Meet link shows. */
export const qaLinkUrl = (link: QaLink) => `${linkBase()}${qaLinkPath(link)}`;

const JUDGE_EVENT_TITLE = "ตัดสินผลงาน Elemental Hackathon";

/** The preview page shows where the Meet button goes, never the real room: its link may be shared. */
export const PREVIEW_MEET_URL = "https://meet.google.com/";

/**
 * The Meet room for an org with a saved time. The shared default room only
 * for an org students could see (invited, or a self-registered org staff
 * approved), as on the owner page; an org's own staff record always counts.
 */
async function meetUrlFor(link: QaLink): Promise<string | null> {
  if (link.org === PREVIEW_ORG) return PREVIEW_MEET_URL;
  const approved = await ownerUploadsAllowed(link.org).catch(() => false);
  return (await loadQaStaff(link.org, { fallback: approved }).catch(() => null))?.meetUrl ?? null;
}

function qaCalendar(link: QaLink, r: OwnerQaRecord): string {
  return googleCalendarUrl({ org: link.org, startsAt: r.startsAt, minutes: r.minutes, savedAt: r.savedAt, ownerUrl: qaLinkUrl(link) });
}

function judgeCalendar(link: QaLink, r: JudgeRecord): string {
  const pageUrl = qaLinkUrl(link);
  return googleCalendarUrl({
    org: link.org,
    startsAt: r.startsAt,
    minutes: r.minutes,
    savedAt: r.savedAt,
    ownerUrl: pageUrl,
    title: JUDGE_EVENT_TITLE,
    details: `ตัดสินผลงานออนไลน์ทาง Google Meet\nลิงก์อยู่ที่หน้านี้: ${pageUrl}`,
  });
}

/** The roles staff put on the link, plus what the owner's confirmation and saved times say. */
function rolesOf(link: QaLink, confirm: Awaited<ReturnType<typeof loadOwnerConfirm>>, qa: OwnerQaRecord | null, judge: JudgeRecord | null): LinkRole[] {
  const has = new Set<LinkRole>(link.roles);
  if (confirm && (confirm.roles.clip || confirm.roles.judge)) has.add("owner");
  if (confirm?.roles.mentor || qa) has.add("qa");
  if (confirm?.roles.judge || judge) has.add("judge");
  if (confirm?.roles.demoDay) has.add("demo");
  return LINK_ROLES.filter((r) => has.has(r));
}

/** Everything the org's page shows. The preview org never reads (or writes) its own sessions. */
export async function loadLinkPage(link: QaLink): Promise<LinkPageState> {
  const preview = link.org === PREVIEW_ORG;
  const [confirm, qa, judge, takenQa, judgeSlots] = await Promise.all([
    preview ? null : loadOwnerConfirm(link.org).catch(() => null),
    preview ? null : loadOwnerQa(link.org),
    preview ? null : loadJudge(link.org),
    loadTakenQaSessions(),
    loadJudgeSlots(),
  ]);
  const roles = rolesOf(link, confirm, qa, judge);
  const element = parseOwnerElement(confirm?.element) ?? link.element ?? qa?.element ?? judge?.element ?? null;
  const qaSaved = roles.includes("qa") ? qa : null;
  const judgeSaved = roles.includes("judge") ? judge : null;
  const meetUrl = qaSaved || judgeSaved ? await meetUrlFor(link) : null;
  const otherJudges = judgeSlots.filter((s) => s.org !== link.org);

  return {
    name: link.name ?? (confirm?.credit?.trim() || qa?.name || link.org),
    element,
    roles,
    preview,
    qa: roles.includes("qa")
      ? {
          session: qaSaved ? { startsAt: qaSaved.startsAt, minutes: qaSaved.minutes } : null,
          taken: takenQa.filter((s) => s.org !== link.org).map((s) => ({ startsAt: s.startsAt, minutes: s.minutes })),
          calendarUrl: qaSaved ? qaCalendar(link, qaSaved) : null,
        }
      : null,
    judge: roles.includes("judge")
      ? {
          session: judgeSaved ? { startsAt: judgeSaved.startsAt } : null,
          taken: otherJudges.filter((s) => element === null || s.element !== element).map((s) => s.startsAt),
          sameElement: element ? otherJudges.filter((s) => s.element === element).map((s) => s.startsAt) : [],
          calendarUrl: judgeSaved ? judgeCalendar(link, judgeSaved) : null,
        }
      : null,
    meetUrl,
  };
}

/**
 * The page after a save, from the state loaded for the save itself: the new
 * time, its calendar entry, and the Meet room now that a time is saved. Saves
 * reading every org's times twice per click.
 */
export async function withSaved(link: QaLink, page: LinkPageState, saved: { qa: OwnerQaRecord } | { judge: JudgeRecord }): Promise<LinkPageState> {
  const meetUrl = page.meetUrl ?? (await meetUrlFor(link));
  if ("qa" in saved && page.qa) {
    return { ...page, meetUrl, qa: { ...page.qa, session: { startsAt: saved.qa.startsAt, minutes: saved.qa.minutes }, calendarUrl: qaCalendar(link, saved.qa) } };
  }
  if ("judge" in saved && page.judge) {
    return { ...page, meetUrl, judge: { ...page.judge, session: { startsAt: saved.judge.startsAt }, calendarUrl: judgeCalendar(link, saved.judge) } };
  }
  return page;
}
